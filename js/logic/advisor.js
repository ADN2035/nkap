/* Le copilote. Par défaut : des règles locales, exigeantes, qui ne font que lire les chiffres de budget.js.

   Un achat est jugé sur le pot où il puise (Plaisir pour un resto, Nécessités pour les courses…).
   L'interface est volontairement petite pour pouvoir brancher un autre conseiller plus tard :
   advise(state, snapshot, request) → { verdict, title, lines, suggestion }.
   verdict : 'ok' | 'warn' | 'no' | 'unknown'. */

import { money, dayMonth, plural, ordinal, capitalize, round2 } from '../lib/format.js';
import { getCategory, getJar, jarName, categoryJar } from '../data/model.js';
import { weekStats, goalStatus } from './budget.js';
import { L } from '../lib/i18n.js';

const FREQUENCY_WATCH = ['sorties', 'shopping', 'loisirs'];
const DAILY_JARS = ['plaisir', 'necessites'];

const potName = (id) => L(`ton pot ${jarName(id)}`, `your ${jarName(id)} jar`);
const days = (n) => plural(n, L('jour', 'day'), L('jours', 'days'));
const quote = (name) => L(`« ${name} »`, `“${name}”`);

export function advise(s, snap, req) {
  const amount = req.amount;
  const jarId = req.jar || categoryJar(req.category);
  const cat = getCategory(req.category);

  if (req.chargeId) {
    const c = s.charges.find((x) => x.id === req.chargeId);
    return {
      verdict: 'ok',
      title: L("C'est déjà prévu.", 'Already planned.'),
      lines: [L(`« ${c?.name} » fait partie de tes charges fixes : je l'ai déjà mis de côté dans ton pot ${jarName(jarId)}.`,
        `${quote(c?.name)} is one of your fixed charges: I've already set it aside in your ${jarName(jarId)} jar.`)],
    };
  }
  if (snap.empty) {
    return {
      verdict: 'unknown',
      title: L('Tes pots sont encore vides.', 'Your jars are still empty.'),
      lines: [L(`Note d'abord ce qui entre, par exemple « Reçu ${money(1500)} de salaire ». Je le répartis, puis je juge.`,
        `First note what comes in, for example “Got paid ${money(1500)}”. I'll split it, then I'll judge.`)],
    };
  }

  // Dépense annuelle : la réserve passe en premier.
  let toJudge = amount;
  const lines = [];
  if (req.annualId) {
    const a = s.annual.find((x) => x.id === req.annualId);
    const r = snap.reserves[req.annualId];
    if (a && r) {
      if (amount <= r.reserved) {
        return {
          verdict: 'ok',
          title: L("Oui. C'est fait pour ça.", "Yes. That's what it's for."),
          lines: [L(`Ta réserve « ${a.name} » le couvre. Il y restera ${money(r.reserved - amount)}.`,
            `Your ${quote(a.name)} reserve covers it. ${money(r.reserved - amount)} will be left in it.`)],
        };
      }
      toJudge = round2(amount - r.reserved);
      lines.push(r.reserved > 0
        ? L(`Ta réserve « ${a.name} » n'a que ${money(r.reserved)} : le reste, ${money(toJudge)}, serait pris sur ${potName(jarId)}.`,
          `Your ${quote(a.name)} reserve only has ${money(r.reserved)}: the rest, ${money(toJudge)}, would come from ${potName(jarId)}.`)
        : L(`Ta réserve « ${a.name} » commence tout juste à se remplir : tout serait pris sur ${potName(jarId)}.`,
          `Your ${quote(a.name)} reserve is only starting to fill: all of it would come from ${potName(jarId)}.`));
    }
  }

  const jar = snap.jars[jarId];
  const p = snap.period;
  const daily = DAILY_JARS.includes(jarId);
  const available = jar.available;
  const after = round2(available - toJudge);
  const perDayAfter = after / p.daysLeft;
  const share = available > 0 ? toJudge / available : Infinity;
  const week = weekStats(snap, req.category);
  const frequent = FREQUENCY_WATCH.includes(req.category) && week.count >= 2;

  let verdict = 'ok';
  if (available <= 0 || after < 0 || share > 0.5) verdict = 'no';
  else if (share > 0.2 || (daily && perDayAfter < jar.normalPerDay * 0.6) || frequent) verdict = 'warn';

  const title = {
    no: available <= 0
      ? L(`Non. ${capitalize(potName(jarId))} est vide.`, `No. ${capitalize(potName(jarId))} is empty.`)
      : after < 0
        ? L(`Non. ${capitalize(potName(jarId))} n'y suffit pas.`, `No. ${capitalize(potName(jarId))} can't cover it.`)
        : L('Pas cette fois.', 'Not this time.'),
    warn: L('Je te le déconseille.', "I'd skip it."),
    ok: share < 0.05 ? L('Vas-y.', 'Go for it.') : L('Vas-y, ça passe.', 'Go ahead, it fits.'),
  }[verdict];

  if (available <= 0) {
    lines.push(available < 0
      ? L(`${capitalize(potName(jarId))} est déjà à découvert de ${money(-available)}.`, `${capitalize(potName(jarId))} is already ${money(-available)} in the red.`)
      : L(`Il ne reste rien dans ${potName(jarId)} jusqu'au ${dayMonth(p.next)}.`, `Nothing is left in ${potName(jarId)} until ${dayMonth(p.next)}.`));
  } else if (after < 0) {
    lines.push(L(`Il n'y a que ${money(available)} dans ${potName(jarId)} : il manquerait ${money(-after)}.`,
      `There's only ${money(available)} in ${potName(jarId)}: you'd be ${money(-after)} short.`));
  } else if (daily) {
    const compare = verdict === 'ok' ? '' : L(` au lieu de ${money(jar.perDay)}`, ` instead of ${money(jar.perDay)}`);
    lines.push(L(`Il te resterait ${money(after)} en ${jarName(jarId)} pour ${days(p.daysLeft)}, soit ${money(perDayAfter)} par jour${compare}.`,
      `You'd have ${money(after)} of ${jarName(jarId)} left for ${days(p.daysLeft)}, so ${money(perDayAfter)} a day${compare}.`));
  } else {
    lines.push(L(`Il resterait ${money(after)} dans ${potName(jarId)}.`, `${money(after)} would be left in ${potName(jarId)}.`));
  }

  if (FREQUENCY_WATCH.includes(req.category) && week.count >= 1) {
    lines.push(L(`Ce serait la ${ordinal(week.count + 1)} fois cette semaine en ${cat.label.toLowerCase()} (${money(week.spent)} déjà).`,
      `It would be the ${ordinal(week.count + 1)} time this week on ${cat.label.toLowerCase()} (${money(week.spent)} already).`));
  }
  if (after < 0 && jarId !== 'securite' && snap.jars.securite.balance > 0) {
    lines.push(L('Le reste viendrait de ta Sécurité. Elle sert aux vrais imprévus, pas à ça.', 'The rest would come from your Security. It is for real emergencies, not this.'));
  } else if (verdict !== 'ok') {
    const monthlySavings = snap.jars.securite.monthly + snap.jars.liberte.monthly;
    if (monthlySavings > 0) {
      const pct = Math.round((toJudge / monthlySavings) * 100);
      lines.push(L(`C'est ${pct} % de ce que tu épargnes en un mois.`, `That's ${pct}% of what you save in a month.`));
    }
  }

  let suggestion = null;
  if (verdict !== 'ok') {
    const cap = Math.floor(Math.max(0, jar.perDay));
    if (available > 0 && p.daysLeft <= 5 && s.income?.fixed > 0) {
      suggestion = L(`Attends ta paie du ${dayMonth(p.next)} : c'est dans ${days(p.daysLeft)}.`, `Wait for your pay on ${dayMonth(p.next)}: that's in ${days(p.daysLeft)}.`);
    } else if (daily && cap > 0 && cap < toJudge) {
      suggestion = L(`Si tu y tiens, reste sous ${money(cap)} : c'est ton ${jarName(jarId)} d'une journée.`, `If you really want it, stay under ${money(cap)}: that's one day of ${jarName(jarId)}.`);
    } else if (available <= 0) {
      suggestion = L(`Plus rien en ${jarName(jarId)} jusqu'à ton prochain revenu.`, `No more ${jarName(jarId)} until your next income.`);
    } else if (!daily && after < 0 && jar.monthly > 0) {
      const wait = Math.max(1, Math.ceil((-after / jar.monthly) * 30.44));
      suggestion = L(`Patiente : au rythme de tes revenus, ton pot pourra le payer dans ${days(wait)} environ.`, `Be patient: at the pace of your income, your jar can pay for it in about ${days(wait)}.`);
    }
  }

  return { verdict, title, lines, suggestion, jar: jarId };
}

/** La phrase qui suit l'enregistrement d'une dépense. */
export function recordComment(s, snap, tx) {
  const jarId = tx.jar || categoryJar(tx.category);
  if (tx.planned) return L(`Charge prévue : prise sur ton pot ${jarName(jarId)}.`, `Planned charge: taken from your ${jarName(jarId)} jar.`);
  if (tx.provision) {
    const name = s.annual.find((a) => a.id === tx.provision)?.name;
    return name ? L(`Pris sur ta réserve « ${name} ».`, `Taken from your ${quote(name)} reserve.`) : L('Pris sur ta réserve annuelle.', 'Taken from your yearly reserve.');
  }
  if (snap.empty) return L('Note aussi ce qui entre : je saurai ce qu’il reste dans tes pots.', 'Note what comes in too: then I’ll know what’s left in your jars.');
  const jar = snap.jars[jarId];
  if (jar.available < 0) return L(`${capitalize(potName(jarId))} est à découvert de ${money(-jar.available)}.`, `${capitalize(potName(jarId))} is ${money(-jar.available)} in the red.`);
  const base = DAILY_JARS.includes(jarId)
    ? L(`Il reste ${money(jar.available)} en ${jarName(jarId)}, soit ${money(jar.perDay)} par jour.`, `${money(jar.available)} of ${jarName(jarId)} left, so ${money(jar.perDay)} a day.`)
    : L(`Il reste ${money(jar.available)} dans ${potName(jarId)}.`, `${money(jar.available)} left in ${potName(jarId)}.`);
  const week = weekStats(snap, tx.category);
  if (FREQUENCY_WATCH.includes(tx.category) && week.count >= 3) {
    const cat = getCategory(tx.category).label.toLowerCase();
    return L(`${capitalize(ordinal(week.count))} fois cette semaine en ${cat}. ${base}`, `${capitalize(ordinal(week.count))} time this week on ${cat}. ${base}`);
  }
  return base;
}

/** Texte à coller dans Claude : uniquement des chiffres, aucune donnée personnelle. */
export function claudePrompt(s, snap, req, result) {
  const cat = getCategory(req.category);
  const jarId = result.jar || req.jar || categoryJar(req.category);
  const week = weekStats(snap, req.category);
  const status = goalStatus(s, snap);
  const goals = s.goals
    .map((g) => L(`${g.name} (${Math.round((status[g.id]?.progress || 0) * 100)} % de ${money(g.target)})`, `${g.name} (${Math.round((status[g.id]?.progress || 0) * 100)}% of ${money(g.target)})`))
    .join(L(' ; ', '; '));
  const pots = Object.values(snap.jars)
    .map((j) => L(`${getJar(j.id).label} ${j.pct} % : ${money(j.available)} disponibles`, `${getJar(j.id).label} ${j.pct}%: ${money(j.available)} available`))
    .join(L(' ; ', '; '));
  const lines = L([
    'Je veux un avis franc et exigeant sur un achat. Je répartis chaque revenu en 6 pots. Voici ma situation, sans données personnelles :',
    `- Achat envisagé : ${money(req.amount)} (catégorie : ${cat.label}, pris sur mon pot ${getJar(jarId).label})`,
    `- Mes pots : ${pots}`,
    `- Jours avant la fin de ma période : ${snap.period.daysLeft}`,
    `- Revenu mensuel estimé : ${money(snap.estIncome)}`,
    `- Cette semaine dans cette catégorie : ${plural(week.count, 'fois', 'fois')}, ${money(week.spent)} au total`,
    goals ? `- Mes objectifs : ${goals}` : null,
    `- Avis de mon outil de budget : « ${result.title} »`,
    '',
    'Dis-moi si je devrais le faire, et propose une alternative concrète. Réponds en 5 lignes maximum, en me tutoyant.',
  ], [
    'I want a frank, demanding opinion on a purchase. I split every income into 6 jars. Here is my situation, with no personal data:',
    `- Purchase I'm considering: ${money(req.amount)} (category: ${cat.label}, from my ${getJar(jarId).label} jar)`,
    `- My jars: ${pots}`,
    `- Days left in my pay period: ${snap.period.daysLeft}`,
    `- Estimated monthly income: ${money(snap.estIncome)}`,
    `- This week in this category: ${plural(week.count, 'time', 'times')}, ${money(week.spent)} in total`,
    goals ? `- My goals: ${goals}` : null,
    `- My budget tool's verdict: “${result.title}”`,
    '',
    'Tell me whether I should do it, and suggest a concrete alternative. Answer in 5 lines at most.',
  ]);
  return lines.filter((l) => l !== null).join('\n');
}
