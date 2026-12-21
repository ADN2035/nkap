/* Calculs du budget. Tout chiffre affiché ou utilisé par le copilote vient d'ici.

   Les 6 pots : chaque revenu est réparti tout de suite selon les pourcentages choisis.
   Solde d'un pot = sa part des revenus + virements reçus − dépenses qui y puisent − virements sortis.
   Disponible d'un pot = solde − charges fixes qui passeront d'ici la fin de la période − réserves annuelles.

   Les charges fixes sont comptées toutes seules le jour où elles passent (postDueCharges dans ledger.js).
   La période va du jour de paie à la veille de la paie suivante (le 1er du mois par défaut). */

import { L } from '../lib/i18n.js';
import { round2, money, monthYear, dayMonth, midnight, toISO, parseISO, addDays, daysBetween, daysInMonth } from '../lib/format.js';
import { JARS, DEFAULT_JARS, categoryJar, jarName } from '../data/model.js';

export const sum = (list, pick = (x) => x) => round2(list.reduce((s, x) => s + (Number(pick(x)) || 0), 0));
const zeroJars = () => Object.fromEntries(JARS.map((j) => [j.id, 0]));
const DAYS_PER_MONTH = 30.44;

export function getPeriod(today, payday = 1) {
  const day = (y, m) => Math.min(payday, daysInMonth(y, m));
  const y = today.getFullYear();
  const m = today.getMonth();
  let start = new Date(y, m, day(y, m));
  if (start > today) start = new Date(y, m - 1, day(y, m - 1));
  const ny = start.getFullYear();
  const nm = start.getMonth() + 1;
  const next = new Date(ny, nm, day(ny, nm));
  const end = addDays(next, -1);
  return {
    start,
    end,
    next,
    daysLeft: daysBetween(today, end) + 1,
    daysTotal: daysBetween(start, end) + 1,
    daysElapsed: daysBetween(start, today) + 1,
  };
}

/* ---------- Répartition des revenus ---------- */

export const jarPcts = (s) => s.settings?.jars || DEFAULT_JARS;
export const pctTotal = (pcts) => JARS.reduce((t, j) => t + (Number(pcts[j.id]) || 0), 0);

/** Répartit un montant selon les pourcentages. L'arrondi au centime va au plus gros pot. */
export function splitIncome(amount, pcts) {
  const out = {};
  let used = 0;
  let biggest = null;
  for (const j of JARS) {
    const pct = Number(pcts[j.id]) || 0;
    if (pct <= 0) continue;
    out[j.id] = round2((amount * pct) / 100);
    used = round2(used + out[j.id]);
    if (!biggest || pct > (Number(pcts[biggest]) || 0)) biggest = j.id;
  }
  if (biggest) out[biggest] = round2(out[biggest] + amount - used);
  return out;
}

export const txJar = (t) => t.jar || categoryJar(t.category);

/** Mouvements d'une transaction sur les pots : [[pot, montant signé], …]. */
export function flows(s, t) {
  if (t.type === 'income') return Object.entries(t.split || splitIncome(t.amount, jarPcts(s)));
  if (t.type === 'expense') return [[txJar(t), -t.amount]];
  if (t.type === 'transfer') return [[t.from, -t.amount], [t.to, t.amount]];
  return [];
}

export function jarBalances(s, untilIso) {
  const b = zeroJars();
  for (const t of s.transactions) {
    if (untilIso && t.date > untilIso) continue;
    for (const [j, d] of flows(s, t)) if (j in b) b[j] = round2(b[j] + d);
  }
  return b;
}

/** Revenu mensuel estimé : le revenu régulier, ou la moyenne de ce qui est entré récemment. */
export function estMonthlyIncome(s, today = midnight()) {
  const fixed = s.income?.fixed || 0;
  const start = s.startDate ? parseISO(s.startDate) : today;
  const since = start > addDays(today, -90) ? start : addDays(today, -90);
  const sinceIso = toISO(since);
  const received = sum(s.transactions.filter((t) => t.type === 'income' && t.date >= sinceIso && t.date <= toISO(today)), (t) => t.amount);
  const days = Math.max(DAYS_PER_MONTH, daysBetween(since, today) + 1);
  return round2(Math.max(fixed, (received / days) * DAYS_PER_MONTH));
}

/* ---------- Charges fixes ---------- */

const occurrence = (day, y, m) => new Date(y, m, Math.min(day || 1, daysInMonth(y, m)));
export const chargeKey = (c, date) => `${c.id}:${toISO(date).slice(0, 7)}`;
export const chargeJar = (c) => categoryJar(c.category || 'logement');

/** Occurrences d'une charge entre deux dates incluses, à partir du jour où elle a été ajoutée. */
function occurrences(c, from, to) {
  const since = c.since ? parseISO(c.since) : from;
  const start = since > from ? since : from;
  const out = [];
  let y = start.getFullYear();
  let m = start.getMonth();
  for (let guard = 0; guard < 36; guard++) {
    const d = occurrence(c.day, y, m);
    if (d > to) break;
    if (d >= start) out.push(d);
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return out;
}

/** Charges passées (jusqu'à aujourd'hui) qui n'ont pas encore été comptées. */
export function dueCharges(s, today = midnight()) {
  const from = s.startDate ? parseISO(s.startDate) : today;
  return s.charges.flatMap((c) =>
    occurrences(c, from, today)
      .filter((d) => !s.postedCharges?.[chargeKey(c, d)])
      .map((date) => ({ charge: c, date })));
}

/** Charges qui passeront d'ici la fin de la période et ne sont pas encore comptées. */
export function pendingCharges(s, today, end) {
  return s.charges.flatMap((c) =>
    occurrences(c, today, end)
      .filter((d) => !s.postedCharges?.[chargeKey(c, d)])
      .map((date) => ({ charge: c, date })));
}

/** Charges qui passent dans les `within` prochains jours. */
export function upcomingCharges(s, today, within = 3) {
  return pendingCharges(s, today, addDays(today, within))
    .map((x) => ({ ...x, days: daysBetween(today, x.date) }))
    .sort((a, b) => a.days - b.days);
}

export const monthlyCharges = (s) => sum(s.charges, (c) => c.amount);

/* ---------- Dépenses annuelles ---------- */

/** Le cycle de 12 mois qui finit avec le mois de la dépense (décembre si aucun mois). */
function cycleStart(a, today) {
  const endMonth = a.month ? a.month - 1 : 11;
  let endYear = today.getFullYear();
  if (today.getMonth() > endMonth) endYear += 1;
  return new Date(endYear - 1, endMonth + 1, 1);
}

/** Ce qui est mis de côté pour une dépense annuelle : 1/12 par mois écoulé, moins ce qui a déjà été dépensé. */
export function annualReserve(s, a, today = midnight()) {
  const cycle = cycleStart(a, today);
  const start = s.startDate ? parseISO(s.startDate) : today;
  const from = start > cycle ? new Date(start.getFullYear(), start.getMonth(), 1) : cycle;
  const months = Math.max(0, (today.getFullYear() - from.getFullYear()) * 12 + today.getMonth() - from.getMonth());
  const accrued = Math.min(a.amount, (a.amount / 12) * months);
  const used = sum(s.transactions.filter((t) => t.provision === a.id && t.date >= toISO(cycle)), (t) => t.amount);
  return { accrued: round2(accrued), used, reserved: Math.max(0, round2(accrued - used)), left: round2(a.amount - used) };
}

export const monthlyReserves = (s) => round2(sum(s.annual, (a) => a.amount) / 12);

/* ---------- La photo du moment ---------- */

export function snapshot(s, now = new Date()) {
  const today = midnight(now);
  const todayIso = toISO(today);
  const period = getPeriod(today, s.settings?.payday || 1);
  const from = toISO(period.start);
  const to = toISO(period.end);
  const pcts = jarPcts(s);
  const balances = jarBalances(s, todayIso);

  const periodIn = zeroJars();
  const periodOut = zeroJars();
  const inPeriod = s.transactions.filter((t) => t.date >= from && t.date <= todayIso);
  for (const t of inPeriod) {
    for (const [j, d] of flows(s, t)) {
      if (!(j in periodIn)) continue;
      if (d > 0) periodIn[j] = round2(periodIn[j] + d);
      else periodOut[j] = round2(periodOut[j] - d);
    }
  }

  const pending = zeroJars();
  const pendingList = pendingCharges(s, today, period.end);
  for (const p of pendingList) pending[chargeJar(p.charge)] = round2(pending[chargeJar(p.charge)] + p.charge.amount);

  const reserves = {};
  const reservedRaw = zeroJars();
  for (const a of s.annual) {
    const r = annualReserve(s, a, today);
    reserves[a.id] = r;
    const j = a.jar || 'plaisir';
    if (j in reservedRaw) reservedRaw[j] = round2(reservedRaw[j] + r.reserved);
  }

  const estIncome = estMonthlyIncome(s, today);
  const jars = {};
  for (const j of JARS) {
    const balance = balances[j.id];
    // Les réserves ne retiennent que l'argent réellement présent dans le pot.
    const reserved = Math.min(reservedRaw[j.id], Math.max(0, round2(balance - pending[j.id])));
    const available = round2(balance - pending[j.id] - reserved);
    const monthly = round2((estIncome * (Number(pcts[j.id]) || 0)) / 100);
    jars[j.id] = {
      id: j.id,
      pct: Number(pcts[j.id]) || 0,
      balance,
      pending: pending[j.id],
      reserved,
      available,
      in: periodIn[j.id],
      out: periodOut[j.id],
      monthly,
      perDay: Math.max(0, available) / period.daysLeft,
      normalPerDay: monthly > 0 ? monthly / DAYS_PER_MONTH : (periodIn[j.id] || 0) / period.daysTotal,
    };
  }

  const expenses = inPeriod.filter((t) => t.type === 'expense');
  const byCategory = {};
  for (const t of expenses) byCategory[t.category] = round2((byCategory[t.category] || 0) + t.amount);

  const weekFrom = toISO(addDays(today, -6));
  const week = s.transactions.filter((t) => t.type === 'expense' && !t.planned && t.date >= weekFrom && t.date <= todayIso);

  const skipped = sum(s.skipped.filter((k) => k.date >= from && k.date <= to), (k) => k.amount);

  return {
    today,
    todayIso,
    period,
    from,
    to,
    pcts,
    jars,
    reserves,
    pendingList,
    estIncome,
    incomeInPeriod: sum(inPeriod.filter((t) => t.type === 'income'), (t) => t.amount),
    spent: sum(expenses, (t) => t.amount),
    byCategory,
    week,
    skipped,
    empty: !s.transactions.some((t) => t.type === 'income'),
  };
}

export function weekStats(snap, category) {
  const list = snap.week.filter((t) => t.category === category);
  return { count: list.length, spent: sum(list, (t) => t.amount) };
}

/* ---------- Objectifs ----------
   Un objectif appartient à un pot. L'argent du pot est partagé entre ses objectifs, en proportion
   de leurs cibles (des projets menés en parallèle). « saved » = ce qui était déjà de côté ailleurs. */

export function goalStatus(s, snap) {
  const out = {};
  for (const j of JARS) {
    const goals = s.goals.filter((g) => (g.jar || 'liberte') === j.id);
    if (!goals.length) continue;
    let pool = Math.max(0, snap.jars[j.id].balance - snap.jars[j.id].reserved);
    const share = {};
    for (const g of goals) share[g.id] = 0;
    // Partage proportionnel, plafonné à ce qui manque à chacun ; le surplus est redistribué.
    for (let round = 0; round < goals.length && pool > 0.005; round++) {
      const open = goals.filter((g) => (g.saved || 0) + share[g.id] < g.target);
      const weight = sum(open, (g) => g.target);
      if (!open.length || weight <= 0) break;
      let given = 0;
      for (const g of open) {
        const need = g.target - (g.saved || 0) - share[g.id];
        const part = Math.min(need, (pool * g.target) / weight);
        share[g.id] += part;
        given += part;
      }
      pool -= given;
      if (given < 0.005) break;
    }
    const open = goals.filter((g) => (g.saved || 0) + share[g.id] < g.target);
    const weight = sum(open, (g) => g.target);
    for (const g of goals) {
      const saved = round2(Math.min(g.target, (g.saved || 0) + share[g.id]));
      const left = round2(Math.max(0, g.target - saved));
      const monthly = left > 0 && weight > 0 ? (snap.jars[j.id].monthly * g.target) / weight : 0;
      const eta = left > 0 && monthly > 0 ? new Date(snap.today.getFullYear(), snap.today.getMonth() + Math.ceil(left / monthly), 1) : null;
      const deadline = g.deadline ? parseISO(g.deadline) : null;
      const monthsLeft = deadline ? Math.max(1, Math.round(daysBetween(snap.today, deadline) / DAYS_PER_MONTH)) : null;
      out[g.id] = {
        saved,
        left,
        progress: g.target > 0 ? saved / g.target : 0,
        monthly: round2(monthly),
        eta,
        late: Boolean(left > 0 && deadline && (!eta || eta > deadline)),
        neededMonthly: deadline && left > 0 ? Math.ceil(left / monthsLeft) : null,
      };
    }
  }
  return out;
}

/* ---------- La phrase du jour ---------- */

export function insight(s, snap) {
  if (snap.empty) return null;
  const pl = snap.jars.plaisir;
  if (pl.available < 0) {
    return L(`Ton pot Plaisir est à découvert de ${money(-pl.available)}. Chaque dollar de plus est pris ailleurs.`,
      `Your Fun jar is ${money(-pl.available)} in the red. Every extra dollar comes from somewhere else.`);
  }
  const up = upcomingCharges(s, snap.today, 2)[0];
  if (up) {
    const when = up.days === 0 ? L("aujourd'hui", 'today') : up.days === 1 ? L('demain', 'tomorrow') : L(`dans ${up.days} jours`, `in ${up.days} days`);
    return L(`${up.charge.name} passe ${when} : ${money(up.charge.amount)}. C'est prévu dans ton pot ${jarName(chargeJar(up.charge))}.`,
      `${up.charge.name} goes out ${when}: ${money(up.charge.amount)}. It's planned in your ${jarName(chargeJar(up.charge))} jar.`);
  }
  const sorties = snap.byCategory.sorties || 0;
  const before = s.profile?.monthly?.sorties || 0;
  if (sorties > 0 && before > 0) {
    return L(`Restos et livraisons : ${money(sorties)} depuis le ${dayMonth(snap.period.start)}. Avant, tu y mettais ${money(before)} par mois.`,
      `Restaurants and delivery: ${money(sorties)} since ${dayMonth(snap.period.start)}. Before, you spent ${money(before)} a month on them.`);
  }
  if (sorties > 0 && pl.monthly > 0 && sorties / pl.monthly >= 0.4) {
    const pct = Math.round((sorties / pl.monthly) * 100);
    return L(`Restos et livraisons : ${money(sorties)} depuis le ${dayMonth(snap.period.start)}, soit ${pct} % de ton pot Plaisir du mois.`,
      `Restaurants and delivery: ${money(sorties)} since ${dayMonth(snap.period.start)}, that's ${pct}% of this month's Fun jar.`);
  }
  const status = goalStatus(s, snap);
  const cushion = s.goals.find((g) => (g.jar || 'liberte') === 'securite' && status[g.id]?.left === 0);
  if (cushion && snap.pcts.securite > 0) {
    return L(`« ${cushion.name} » est plein. Tu peux basculer une partie de ta Sécurité vers ta Liberté financière.`,
      `“${cushion.name}” is full. You can shift part of your Security to your Financial freedom.`);
  }
  if (snap.skipped > 0) {
    return L(`Tu as renoncé à ${money(snap.skipped)} depuis le ${dayMonth(snap.period.start)}. Ça compte.`,
      `You've passed on ${money(snap.skipped)} since ${dayMonth(snap.period.start)}. That counts.`);
  }
  const g = s.goals.find((x) => status[x.id]?.eta);
  if (g) {
    const pct = Math.round(status[g.id].progress * 100);
    return L(`« ${g.name} » : ${pct} %. À ce rythme, atteint en ${monthYear(status[g.id].eta)}.`,
      `“${g.name}”: ${pct}%. At this pace, reached in ${monthYear(status[g.id].eta)}.`);
  }
  return null;
}
