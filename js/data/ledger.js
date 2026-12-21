/* Opérations sur les transactions, avec mise à jour du solde des comptes.
   Les pots ne sont jamais stockés : ils se recalculent à partir des transactions (budget.js). */

import { round2, todayISO, toISO, midnight, parseISO } from '../lib/format.js';
import { uid, mainAccount, INCOME_CATEGORY } from './model.js';
import { splitIncome, jarPcts, dueCharges, chargeKey } from '../logic/budget.js';

/** Construit une transaction à partir d'une saisie analysée. */
export function makeTx(state, type, req) {
  const tx = {
    id: uid(),
    type,
    amount: round2(req.amount),
    category: type === 'income' ? INCOME_CATEGORY.id : req.category || 'autres',
    description: req.description || '',
    date: req.date || todayISO(),
    accountId: req.accountId || mainAccount(state)?.id || null,
    noBalance: Boolean(req.noBalance),
    createdAt: Date.now(),
  };
  if (type === 'income') {
    tx.splitMode = req.toJar || 'pots';
    tx.split = req.toJar ? { [req.toJar]: tx.amount } : splitIncome(tx.amount, jarPcts(state));
  } else {
    if (req.jar) tx.jar = req.jar;
    if (req.chargeId) tx.planned = req.chargeId;
    if (req.annualId) tx.provision = req.annualId;
  }
  return tx;
}

/** Déplace de l'argent d'un pot à l'autre. Aucun effet sur les comptes : les pots sont virtuels. */
export function makeTransfer(from, to, amount, description = '') {
  return {
    id: uid(),
    type: 'transfer',
    amount: round2(amount),
    from,
    to,
    category: 'transfert',
    description,
    date: todayISO(),
    noBalance: true,
    createdAt: Date.now(),
  };
}

/** Nouvelle répartition d'un revenu : selon les pots, ou tout sur un seul. */
export function resplit(state, tx, mode) {
  tx.splitMode = mode;
  tx.split = mode === 'pots' ? splitIncome(tx.amount, jarPcts(state)) : { [mode]: tx.amount };
}

const effect = (tx) => (tx.type === 'income' ? tx.amount : tx.type === 'expense' ? -tx.amount : 0);

function applyBalance(state, tx, sign) {
  if (tx.noBalance) return;
  const account = state.accounts.find((a) => a.id === tx.accountId);
  if (account) account.balance = round2((account.balance || 0) + sign * effect(tx));
}

export function addTx(state, tx) {
  state.transactions.push(tx);
  applyBalance(state, tx, 1);
  if (tx.planned) {
    const charge = state.charges.find((c) => c.id === tx.planned);
    if (charge) {
      const key = chargeKey(charge, parseISO(tx.date));
      state.postedCharges[key] ||= tx.id;
    }
  }
}

export function removeTx(state, id) {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return;
  applyBalance(state, tx, -1);
  state.transactions = state.transactions.filter((t) => t.id !== id);
}

export function updateTx(state, id, patch) {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return;
  applyBalance(state, tx, -1);
  const amountChanged = patch.amount !== undefined && patch.amount !== tx.amount;
  Object.assign(tx, patch);
  if (tx.type === 'income' && amountChanged) resplit(state, tx, tx.splitMode || 'pots');
  applyBalance(state, tx, 1);
}

/** Compte les charges fixes passées. Renvoie le nombre de charges ajoutées. */
export function postDueCharges(state, today = midnight()) {
  const due = dueCharges(state, today);
  for (const { charge, date } of due) {
    const tx = makeTx(state, 'expense', {
      amount: charge.amount,
      category: charge.category || 'logement',
      description: charge.name,
      date: toISO(date),
      accountId: charge.accountId || null,
      chargeId: charge.id,
    });
    tx.auto = true;
    state.transactions.push(tx);
    applyBalance(state, tx, 1);
    state.postedCharges[chargeKey(charge, date)] = tx.id;
  }
  return due.length;
}
