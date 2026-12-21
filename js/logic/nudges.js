/* La bonne question au bon moment, à l'ouverture de l'appli.

   Une seule à la fois, la plus utile ; rien quand il n'y a rien d'utile à dire.
   Une question écartée ne revient pas (sa clé contient le jour, la période ou l'étape).
   Pas de rappel quand l'appli est fermée : les vraies notifications viendront plus tard.

   nextQuestion(state, snapshot, now) → null | {
     key, title, line,
     primary: { label, action: 'payday'|'note'|'pots'|'balance', amount?, accountName? },
     secondary: { label }        // écarte la question
   } */

import { money, money0, monthYear, dayMonth, toISO, daysBetween, parseISO } from '../lib/format.js';
import { goalStatus } from './budget.js';
import { L } from '../lib/i18n.js';

const quote = (name) => L(`« ${name} »`, `“${name}”`);

const MILESTONES = [1, 0.75, 0.5, 0.25];

export function nextQuestion(s, snap, now = new Date()) {
  if (!s) return null;
  const seen = (key) => Boolean(s.dismissed?.[key]);
  const today = toISO(now);
  const hour = now.getHours();
  const candidates = [payday, goalStep, evening, weekend, balance];
  // Budget encore vide : seule la paie a du sens.
  for (const ask of snap.empty ? [payday] : candidates) {
    const q = ask(s, snap, { today, hour, now });
    if (q && !seen(q.key)) return q;
  }
  return null;
}

/** Le jour de paie (et la semaine qui suit), tant qu'elle n'est pas notée. */
function payday(s, snap, { today }) {
  const fixed = s.income?.fixed || 0;
  if (!fixed) return null;
  const already = s.transactions.some((t) => t.type === 'income' && t.date >= snap.from && t.amount >= fixed * 0.5);
  const fresh = snap.period.daysElapsed <= 7 && snap.from >= (s.startDate || '');
  if (already || !fresh) return null;
  return {
    key: `payday:${snap.from}:${today}`,
    title: L(`Ta paie de ${money(fixed)} est arrivée ?`, `Has your ${money(fixed)} pay arrived?`),
    line: L('Je la répartis dans tes pots dès que tu confirmes.', 'I’ll split it into your jars as soon as you confirm.'),
    primary: { label: L('Oui, la répartir', 'Yes, split it'), action: 'payday', amount: fixed },
    secondary: { label: L('Pas encore', 'Not yet') },
  };
}

/** Une étape d'objectif franchie : 25, 50, 75, 100 %. Une seule fois par étape. */
function goalStep(s, snap) {
  if (!s.goals.length) return null;
  const status = goalStatus(s, snap);
  for (const g of s.goals) {
    const st = status[g.id];
    if (!st) continue;
    const step = MILESTONES.find((m) => st.progress >= m);
    if (!step) continue;
    const key = `goal:${g.id}:${step * 100}`;
    if (s.dismissed?.[key]) continue;
    // Les étapes déjà dépassées à la création de l'objectif ne comptent pas : on ne fête que le progrès.
    if (step < 1 && st.saved - (g.saved || 0) <= 0) continue;
    return step === 1
      ? {
        key,
        title: L(`« ${g.name} » est atteint.`, `${quote(g.name)} is reached.`),
        line: L(`${money0(g.target)} de côté. Choisis la suite : un nouvel objectif, ou réduire ce pot.`,
          `${money0(g.target)} set aside. Choose what’s next: a new goal, or a smaller jar.`),
        primary: { label: L('Voir mes pots', 'See my jars'), action: 'pots' },
        secondary: { label: L('Plus tard', 'Later') },
      }
      : {
        key,
        title: L(`« ${g.name} » : ${step * 100} %.`, `${quote(g.name)}: ${step * 100}%.`),
        line: st.eta
          ? L(`Encore ${money0(st.left)}. À ce rythme, atteint en ${monthYear(st.eta)}.`, `${money0(st.left)} to go. At this pace, reached in ${monthYear(st.eta)}.`)
          : L(`Encore ${money0(st.left)}.`, `${money0(st.left)} to go.`),
        primary: { label: L('Voir mes pots', 'See my jars'), action: 'pots' },
        secondary: { label: L('Compris', 'Got it') },
      };
  }
  return null;
}

/** Le soir, si rien n'a été noté aujourd'hui : c'est ce qui attrape les dépenses oubliées. */
function evening(s, snap, { today, hour }) {
  if (hour < 18) return null;
  const noted = s.transactions.some((t) => t.type === 'expense' && !t.planned && (t.date === today || toISO(new Date(t.createdAt)) === today));
  const asked = s.skipped.some((x) => x.date === today);
  if (noted || asked) return null;
  return {
    key: `evening:${today}`,
    title: L('Une dépense aujourd’hui ?', 'Spent anything today?'),
    line: L('Note-la maintenant, tant que tu t’en souviens.', 'Note it now, while you remember.'),
    primary: { label: L('La noter', 'Note it'), action: 'note' },
    secondary: { label: L('Rien aujourd’hui', 'Nothing today') },
  };
}

/** Vendredi et samedi : ce que le Plaisir permet pour le week-end. */
function weekend(s, snap, { now }) {
  const day = now.getDay();
  if (day !== 5 && day !== 6) return null;
  const pl = snap.jars.plaisir;
  if (pl.available <= 0 || pl.perDay <= 0) return null;
  const friday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (day - 5));
  const days = Math.min(day === 5 ? 3 : 2, snap.period.daysLeft || 3);
  const budget = Math.min(pl.available, pl.perDay * days);
  return {
    key: `weekend:${toISO(friday)}`,
    title: L(`Ton Plaisir pour le week-end : ${money0(budget)}.`, `Your Fun for the weekend: ${money0(budget)}.`),
    line: budget < pl.available
      ? L(`Au-delà, c’est la semaine prochaine qui paie. Il te reste ${money0(pl.available)} jusqu’au ${dayMonth(snap.period.end)}.`,
        `Beyond that, next week pays. You have ${money0(pl.available)} left until ${dayMonth(snap.period.end)}.`)
      : L('C’est tout ce qu’il reste dans le pot jusqu’à la paie.', 'That’s all that’s left in the jar until payday.'),
    primary: null,
    secondary: { label: L('Compris', 'Got it') },
  };
}

/** Toutes les deux semaines, recaler le solde du compte principal. */
function balance(s, snap, { now }) {
  const account = s.accounts.find((a) => a.kind === 'courant') || s.accounts[0];
  if (!account) return null;
  const since = account.balanceDate ? daysBetween(parseISO(account.balanceDate), now) : 99;
  if (since < 14) return null;
  // Une fois par période de deux semaines.
  const fortnight = Math.floor(daysBetween(new Date(2026, 0, 5), now) / 14);
  return {
    key: `balance:${account.id}:${fortnight}`,
    title: L(`Combien as-tu sur « ${account.name} » ?`, `How much is in ${quote(account.name)}?`),
    line: L('Je compare avec mes comptes : c’est ce qui retrouve les dépenses oubliées.', 'I’ll compare it with my numbers: that’s how forgotten spending turns up.'),
    primary: { label: L('Le dire', 'Tell me'), action: 'balance', accountName: account.name },
    secondary: { label: L('Plus tard', 'Later') },
  };
}
