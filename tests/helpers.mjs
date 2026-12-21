/* Outils communs aux tests : un budget d'exemple, au Canada, en décembre 2026. */

import { setLang } from '../js/lib/i18n.js';
import { setCurrency } from '../js/lib/format.js';
import { defaultState } from '../js/data/model.js';
import { makeTx, addTx, postDueCharges } from '../js/data/ledger.js';
import { parse } from '../js/logic/parser.js';

/** Fixe la langue et la monnaie (Node a un navigateur « en-US » : sans ça, tout serait en anglais). */
export function setup(lang = 'fr', currency = 'CAD') {
  setLang(lang, { remember: false });
  setCurrency(currency);
}

/** Un budget commencé le 1er décembre, avec un loyer, une réserve de Noël et deux objectifs. */
export function sampleState() {
  const s = defaultState({ currency: 'CAD' });
  s.startDate = '2026-12-01';
  s.accounts.push({ id: 'acc', name: 'Compte chèques', kind: 'courant', balance: 2000, balanceDate: '2026-11-01' });
  s.charges.push({ id: 'rent', name: 'Loyer', amount: 700, day: 1, category: 'logement', since: '2026-12-01' });
  s.charges.push({ id: 'netflix', name: 'Netflix', amount: 13.49, day: 21, category: 'abonnements', since: '2026-12-01' });
  s.annual.push({ id: 'xmas', name: 'Noël', amount: 600, month: 12, jar: 'plaisir' });
  s.goals.push({ id: 'cushion', name: 'Matelas de sécurité', target: 5000, saved: 600, jar: 'securite' });
  return s;
}

/** Note une phrase comme dans la zone de saisie. */
export function note(s, text, date) {
  const req = parse(text, s);
  const tx = makeTx(s, req.intent === 'income' ? 'income' : 'expense', { ...req, date });
  addTx(s, tx);
  return tx;
}

/** Le budget d'exemple, avec une paie de 3 000 $, les charges passées et quelques restos. */
export function busyState() {
  const s = sampleState();
  note(s, 'Reçu 3000 $ de salaire', '2026-12-02');
  postDueCharges(s, new Date(2026, 11, 20));
  note(s, 'Deliveroo 28', '2026-12-18');
  note(s, 'Uber Eats 22,50', '2026-12-19');
  return s;
}

export const DEC_20 = new Date(2026, 11, 20, 12);
