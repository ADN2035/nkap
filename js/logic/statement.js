/* Lecture et analyse d'un relevé bancaire, sans IA, sur l'appareil.

   readStatement(lines) : des lignes (PDF, CSV ou texte collé) → des opérations { date, description, amount, type }.
     Le sens (dépense ou revenu) est trouvé, dans l'ordre : par l'évolution du solde, par la colonne
     (Retraits / Dépôts), par le signe, puis par des mots-clés.
   analyze(ops) : revenus réguliers, charges et abonnements récurrents, dépenses par catégorie.

   Les descriptions sont nettoyées : aucun numéro (carte, compte, référence) n'est conservé. */

import { normalize, round2, toISO, capitalize } from '../lib/format.js';
import { categoryJar } from '../data/model.js';
import { guessCategory } from './parser.js';
import { L } from '../lib/i18n.js';

const MONTHS = {
  jan: 1, janv: 1, janvier: 1, january: 1,
  feb: 2, fev: 2, fevr: 2, fevrier: 2, february: 2,
  mar: 3, mars: 3, march: 3,
  apr: 4, avr: 4, avril: 4, april: 4,
  may: 5, mai: 5,
  jun: 6, juin: 6, june: 6,
  jul: 7, juil: 7, juillet: 7, july: 7,
  aug: 8, aou: 8, aout: 8, august: 8,
  sep: 9, sept: 9, septembre: 9, september: 9,
  oct: 10, octobre: 10, october: 10,
  nov: 11, novembre: 11, november: 11,
  dec: 12, decembre: 12, december: 12,
};
const MONTH_WORD = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');

// Dates en début de ligne. Les groupes nommés disent l'ordre des éléments.
const DATE_PATTERNS = [
  new RegExp(`^(?<y>20\\d\\d)[-/.](?<m>\\d{1,2})[-/.](?<d>\\d{1,2})\\b`),
  new RegExp(`^(?<a>\\d{1,2})[-/.](?<b>\\d{1,2})[-/.](?<y>(?:20)?\\d\\d)\\b`),
  new RegExp(`^(?<d>\\d{1,2})\\s?(?<mon>${MONTH_WORD})\\.?(?:\\s?(?<y>20\\d\\d))?\\b`),
  new RegExp(`^(?<mon>${MONTH_WORD})\\.?\\s?(?<d>\\d{1,2})(?:,?\\s(?<y>20\\d\\d))?\\b`),
  new RegExp(`^(?<a>\\d{1,2})[-/.](?<b>\\d{1,2})\\b(?![-/.]\\d)`),
];

const AMOUNT_RE = /(?<![\d.,])(\(?-?\s?\$?\s?(?:\d{1,3}(?:[ \u00a0\u202f.,]\d{3})+|\d+)[.,]\d{2}\)?)(\s?\$)?(\s?(?:-|CR|DR|cr|dr)\b|-(?=\s|$))?/g;

const SKIP_RE = /\b(solde (d'ouverture|reporte|precedent|anterieur|de fermeture|final|au)|opening balance|closing balance|balance forward|previous balance|nouveau solde|ancien solde|total|sous-total|sommaire|interets? (crediteurs|debiteurs) au|taux|limite de credit|credit limit|paiement minimum|minimum payment)\b/;
const OPENING_RE = /\b(solde (d'ouverture|reporte|precedent|anterieur|au debut)|opening balance|balance forward|previous balance|ancien solde)\b/;
const TRANSFER_RE = /\b(virement (entre|a|vers|de) (mes )?comptes?|transfert entre|transfer (to|from|between)|paiement (de )?carte|paiement - merci|payment - thank you|payment thank you|merci pour votre paiement|retrait au guichet|guichet automatique|atm withdrawal|vers celi|vers epargne)\b/;
const INCOME_RE = /\b(paie|payroll|salaire|depot direct|direct deposit|depot|deposit|virement recu|virement interac recu|e-transfer (received|recu)|transfert recu|remboursement|refund|interets|interest|bourse|ristourne|cashback|credit)\b/;
const RECURRING_RE = /\b(preautorise|pre-autorise|preauthorized|pre-authorized|ppa|dpa|pad|prelevement|abonnement|subscription|recurrent|recurring|mensuel|monthly)\b/;
const HEADER = {
  debit: /\b(retraits?|debits?|withdrawals?|paid out|sorties|montant debite|cheques et debits)\b/,
  credit: /\b(depots?|credits?|deposits?|paid in|entrees|montant credite)\b/,
  balance: /\b(solde|balance)\b/,
  amount: /\b(montant|amount)\b/,
  date: /\b(date)\b/,
};
const CARD_RE = /\b(carte de credit|credit card|visa|mastercard|american express|amex)\b/;

function parseAmount(raw, after = '') {
  let s = raw.replace(/[\s\u00a0\u202f$]/g, '');
  const neg = /^\(.*\)$/.test(s) || s.includes('-') || /-|cr\b/i.test(after);
  s = s.replace(/[()-]/g, '');
  const sep = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  const value = Number(`${s.slice(0, sep).replace(/[.,]/g, '')}.${s.slice(sep + 1)}`);
  return { value: round2(value), negative: neg, credit: /cr\b/i.test(after) };
}

/** Montants d'une ligne, avec leur position horizontale approximative. */
function amountsOf(line) {
  const out = [];
  for (const sg of line.segments) {
    for (const m of sg.text.matchAll(AMOUNT_RE)) {
      const a = parseAmount(m[1], m[3] || '');
      if (!(a.value >= 0)) continue;
      const ratio = (m.index + m[0].length / 2) / Math.max(1, sg.text.length);
      out.push({ ...a, x: sg.x + (sg.xEnd - sg.x) * ratio, xEnd: sg.x + (sg.xEnd - sg.x) * ((m.index + m[0].length) / Math.max(1, sg.text.length)), index: m.index, length: m[0].length, segment: sg });
    }
  }
  return out;
}

function matchDate(text) {
  const t = normalize(text);
  for (const re of DATE_PATTERNS) {
    const m = re.exec(t);
    if (m) return { groups: m.groups, length: m[0].length };
  }
  return null;
}

function headerColumns(line) {
  const cols = {};
  let hits = 0;
  for (const sg of line.segments) {
    const t = normalize(sg.text);
    for (const [key, re] of Object.entries(HEADER)) {
      if (re.test(t) && cols[key] === undefined) {
        cols[key] = (sg.x + sg.xEnd) / 2;
        cols[`${key}End`] = sg.xEnd;
        hits++;
      }
    }
  }
  return hits >= 2 && (cols.debit !== undefined || cols.credit !== undefined || cols.amount !== undefined || cols.balance !== undefined) ? cols : null;
}

/** Description lisible et sans numéros. */
function cleanDescription(text) {
  return text
    .replace(/\b[xX*•]{2,}\s?\d{2,4}\b/g, ' ')
    .replace(/#?\b\d{4,}\b/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?\b/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-–:*#.]+|[\s\-–:*#.]+$/g, '')
    .slice(0, 60)
    .trim();
}

const titleCase = (s) =>
  s.toLowerCase().replace(/(^|[\s\-'’/.])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

export function readStatement(lines, { today = new Date() } = {}) {
  const fullText = normalize(lines.map((l) => l.text).join('\n'));
  const isCard = CARD_RE.test(fullText) && !/\b(compte cheques|compte courant|chequing|checking)\b/.test(fullText);

  // Ordre jour/mois : un premier nombre > 12 dit « jour d'abord », un second > 12 dit « mois d'abord ».
  let dayFirst = true;
  for (const l of lines) {
    const m = matchDate(l.segments[0]?.text || '');
    if (m?.groups.a) {
      if (Number(m.groups.a) > 12) { dayFirst = true; break; }
      if (Number(m.groups.b) > 12) { dayFirst = false; break; }
    }
  }
  const years = [...fullText.matchAll(/\b(20\d\d)\b/g)].map((m) => Number(m[1])).filter((y) => y <= today.getFullYear() + 1);
  const refYear = years.length ? Math.max(...years) : today.getFullYear();

  const toDate = (g) => {
    let d;
    let m;
    if (g.mon) {
      m = MONTHS[g.mon];
      d = Number(g.d);
    } else if (g.a) {
      d = Number(dayFirst ? g.a : g.b);
      m = Number(dayFirst ? g.b : g.a);
    } else {
      d = Number(g.d);
      m = Number(g.m);
    }
    let y = g.y ? Number(g.y.length === 2 ? `20${g.y}` : g.y) : refYear;
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    let date = new Date(y, m - 1, d);
    if (!g.y && date > today) date = new Date(y - 1, m - 1, d);
    return date;
  };

  const ops = [];
  let cols = null;
  let prevBalance = null;
  let signedSeen = false;
  let last = null;

  for (const line of lines) {
    const norm = normalize(line.text);
    const header = headerColumns(line);
    if (header && !matchDate(line.segments[0]?.text || '')) {
      cols = header;
      continue;
    }
    const amounts = amountsOf(line);
    if (OPENING_RE.test(norm) && amounts.length) {
      prevBalance = amounts.at(-1).negative ? -amounts.at(-1).value : amounts.at(-1).value;
      continue;
    }
    const first = line.segments[0]?.text || '';
    const dm = matchDate(first);
    if (!dm) {
      // Suite de description sur la ligne suivante.
      if (last && !amounts.length && line.segments.length <= 2 && !SKIP_RE.test(norm) && norm.length < 60 && line.page === last.page && last.description.length < 40) {
        last.description = `${last.description} ${line.text}`.trim();
      }
      continue;
    }
    if (SKIP_RE.test(norm) || !amounts.length) continue;
    const date = toDate(dm.groups);
    if (!date) continue;

    // Description : le texte entre la date (et une 2e date éventuelle) et le premier montant.
    let afterDate = first.slice(dm.length) + '   ' + line.segments.slice(1).map((sg) => sg.text).join('   ');
    const dm2 = matchDate(afterDate.trim());
    if (dm2) afterDate = afterDate.trim().slice(dm2.length);
    const firstAmountText = amounts[0].segment.text.slice(amounts[0].index, amounts[0].index + amounts[0].length);
    const cut = afterDate.indexOf(firstAmountText.trim());
    const description = cleanDescription(cut >= 0 ? afterDate.slice(0, cut) : afterDate);

    let main = amounts[0];
    let balance = null;
    if (amounts.length >= 2) {
      balance = amounts.at(-1);
      main = amounts[0];
    }
    let type = null;

    // 1. L'évolution du solde.
    if (balance && prevBalance !== null) {
      const b = balance.negative ? -balance.value : balance.value;
      if (Math.abs(prevBalance - main.value - b) < 0.011) type = 'expense';
      else if (Math.abs(prevBalance + main.value - b) < 0.011) type = 'income';
    }
    // 2. La colonne.
    if (!type && cols) {
      const center = (main.x + main.xEnd) / 2;
      const dist = (k) => (cols[k] === undefined ? Infinity : Math.min(Math.abs(center - cols[k]), Math.abs(main.xEnd - cols[`${k}End`])));
      const dd = dist('debit');
      const dc = dist('credit');
      if (dd !== Infinity || dc !== Infinity) type = dd <= dc ? 'expense' : 'income';
    }
    // 3. Le signe.
    if (!type && (main.negative || main.credit)) {
      signedSeen = true;
      type = isCard ? 'credit' : 'expense';
    }
    if (!type && signedSeen && !isCard) type = 'income';
    // 4. Les mots.
    const dn = normalize(description);
    if (!type) type = isCard ? 'expense' : INCOME_RE.test(dn) ? 'income' : 'expense';

    if (balance) prevBalance = balance.negative ? -balance.value : balance.value;
    else if (prevBalance !== null && type !== 'credit') prevBalance = round2(prevBalance + (type === 'income' ? main.value : -main.value));

    if (TRANSFER_RE.test(dn)) type = 'transfer';
    if (type === 'credit') type = INCOME_RE.test(dn) && !/paiement|payment/.test(dn) ? 'refund' : 'transfer';
    if (!main.value) continue;
    last = { date: toISO(date), description: titleCase(description || L('Opération', 'Transaction')), amount: main.value, type, page: line.page };
    ops.push(last);
  }
  return ops.map(({ page, ...o }) => o);
}

/* ---------- CSV ---------- */

/** Un CSV devient des lignes « colonnes », pour passer par la même lecture que les PDF. */
export function csvLines(text) {
  const rows = String(text).split(/\r?\n/).filter((r) => r.trim());
  const sample = rows.slice(0, 10).join('\n');
  const delim = [';', ',', '\t'].map((d) => [d, sample.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const split = (row) => {
    const out = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c === '"') {
        if (quoted && row[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
      } else if (c === delim && !quoted) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  };
  return rows.map((row, i) => {
    const cells = split(row);
    const segments = cells
      .map((t, k) => {
        // Montant sans décimales dans un CSV (« -28 ») : on ajoute ,00 pour qu'il soit reconnu.
        const v = /^-?\$?\s?\d+$/.test(t) && k > 0 ? `${t}.00` : t;
        return { x: k * 100, xEnd: k * 100 + 80, text: v };
      })
      .filter((sg) => sg.text);
    return { page: 1, y: -i, segments, text: segments.map((sg) => sg.text).join('   ') };
  });
}

/* ---------- Analyse ---------- */

const NOISE = new Set(
  ('achat paiement payment pmt pos debit interac retrait withdrawal prelevement preautorise preauthorized ppa dpa pad ' +
    'depot direct deposit virement recu transfert e-transfer pending mensuel monthly ' +
    'facture bill www com inc ltd ltee ca qc on bc ab mtl montreal toronto quebec laval gatineau ottawa vancouver ' +
    'canada can usa ca/ de du des la le les sur par au aux en carte card visa mastercard debit/achat purchase tpv ' +
    'internet online en ligne mobile app apple pay google pay paypal *').split(' ')
);

export function merchantKey(description) {
  const words = normalize(description)
    .replace(/[^a-z& ]+/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 2 && !NOISE.has(w));
  return words.slice(0, 2).join(' ');
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};

/** Texte pour deviner la catégorie : sans ponctuation collée (« DOORDASH*MAMIE » → « doordash mamie »). */
export const plainText = (s) => normalize(s).replace(/[^a-z0-9&' -]+/g, ' ').replace(/\s+/g, ' ').trim();

function displayName(group) {
  const best = group.items.map((o) => o.description).sort((a, b) => a.length - b.length)[0] || group.key;
  const words = best
    .replace(/[*#.]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && /\p{L}/u.test(w) && !/\d/.test(w) && !NOISE.has(normalize(w)));
  const name = (words.slice(0, 3).join(' ') || best).toLowerCase();
  return capitalize(name.replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()));
}

export function analyze(ops, { learned = {} } = {}) {
  const real = ops.filter((o) => o.type === 'expense' || o.type === 'income');
  if (!real.length) return null;
  const dates = real.map((o) => o.date).sort();
  const from = dates[0];
  const to = dates.at(-1);
  const days = (new Date(to) - new Date(from)) / 86_400_000 + 1;
  const months = Math.max(1, Math.round(days / 30.44));

  const groupsOf = (type) => {
    const map = new Map();
    for (const o of real.filter((x) => x.type === type)) {
      const key = merchantKey(o.description) || normalize(o.description);
      if (!map.has(key)) map.set(key, { key, items: [] });
      map.get(key).items.push(o);
    }
    return [...map.values()];
  };

  // Revenus.
  const incomes = real.filter((o) => o.type === 'income');
  const incomeTotal = round2(incomes.reduce((s, o) => s + o.amount, 0));
  const incomeSources = groupsOf('income')
    .map((g) => {
      const total = round2(g.items.reduce((s, o) => s + o.amount, 0));
      const regular = g.items.length >= Math.max(2, months) || /\b(paie|payroll|salaire|depot direct|direct deposit|bourse)\b/.test(g.key + ' ' + normalize(g.items[0].description));
      const perMonth = g.items.length / months;
      // Les virements entre particuliers portent un nom de personne : on ne l'affiche pas.
      const personal = /\b(interac|virement|e-transfer|transfert)\b/.test(normalize(g.items[0].description));
      return { name: personal ? L('Virements Interac reçus', 'Interac e-Transfers received') : displayName(g), monthly: round2(total / months), count: g.items.length, perMonth, regular, day: Math.min(...g.items.map((o) => Number(o.date.slice(8)))) };
    })
    .sort((a, b) => b.monthly - a.monthly);
  const regular = incomeSources.filter((x) => x.regular);

  // Charges et abonnements : même commerçant, montant stable, chaque mois.
  const charges = [];
  for (const g of groupsOf('expense')) {
    const amounts = g.items.map((o) => o.amount);
    const med = median(amounts);
    const monthsSeen = new Set(g.items.map((o) => o.date.slice(0, 7))).size;
    const stable = amounts.every((a) => Math.abs(a - med) <= Math.max(1, med * 0.12));
    const norm = plainText(g.items.map((o) => o.description).join(' '));
    const category = guessCategory(norm, learned);
    const known = ['abonnements', 'logement'].includes(category) || RECURRING_RE.test(norm) || /\b(loyer|rent|assurance|insurance)\b/.test(norm);
    const everyday = ['sorties', 'courses', 'transport', 'shopping'].includes(category);
    const recurring = (monthsSeen >= 2 && stable && monthsSeen >= Math.min(months, 3) - 1) || (months === 1 && known && g.items.length <= 2);
    if (!recurring || med < 3 || (everyday && !(monthsSeen >= 2 && stable && RECURRING_RE.test(norm)))) continue;
    charges.push({
      name: displayName(g),
      amount: round2(med),
      day: median(g.items.map((o) => Number(o.date.slice(8)))) || 1,
      category: category === 'autres' ? 'logement' : category,
    });
  }
  charges.sort((a, b) => b.amount - a.amount);

  // Habitudes : dépenses par catégorie, en moyenne par mois.
  const byCat = {};
  for (const o of real.filter((x) => x.type === 'expense')) {
    const c = guessCategory(plainText(o.description), learned);
    byCat[c] = round2((byCat[c] || 0) + o.amount);
  }
  const monthly = Object.fromEntries(Object.entries(byCat).map(([c, v]) => [c, round2(v / months)]));
  const categories = Object.entries(monthly).map(([id, amount]) => ({ id, amount })).sort((a, b) => b.amount - a.amount);
  const spentMonthly = round2(categories.reduce((s, c) => s + c.amount, 0));
  const incomeMonthly = round2(incomeTotal / months);
  const shareOf = (jar) => (incomeMonthly > 0 ? Math.round((categories.filter((c) => categoryJar(c.id) === jar).reduce((s, c) => s + c.amount, 0) / incomeMonthly) * 100) : null);

  return {
    from,
    to,
    months,
    count: real.length,
    ignored: ops.length - real.length,
    incomeMonthly,
    incomeSources,
    regularMonthly: round2(regular.reduce((s, x) => s + x.monthly, 0)),
    // Rappel de paie seulement pour un revenu versé une fois par mois.
    paycheck: regular.find((x) => Math.round(x.perMonth) === 1) || null,
    charges,
    categories,
    monthly,
    spentMonthly,
    shares: { necessites: shareOf('necessites'), plaisir: shareOf('plaisir') },
  };
}
