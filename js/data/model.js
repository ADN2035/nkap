/* Modèle de données : pots, catégories, monnaies, état par défaut, suggestions. */

import { todayISO } from '../lib/format.js';
import { L, getLang } from '../lib/i18n.js';

/* ---------- Les 6 pots ----------
   Chaque revenu est réparti tout de suite entre six pots, en pourcentages.
   Méthode des « 6 comptes » (T. Harv Eker), ajustable par chacun. */

// Chaque texte existe en deux langues ; `label`, `short` et `hint` donnent celui de la langue courante.
// `names` garde tous les noms, pour comprendre « pour mon matelas » comme « for my Security jar ».
function bilingual(base, fr, en) {
  return Object.defineProperties(base, {
    label: { get: () => L(fr.label, en.label), enumerable: true },
    short: { get: () => L(fr.short, en.short), enumerable: true },
    hint: { get: () => L(fr.hint, en.hint), enumerable: true },
    text: { get: () => L(fr.text, en.text), enumerable: true },
    names: { value: [fr.label, fr.short, en.label, en.short].filter(Boolean) },
  });
}

export const JARS = [
  bilingual({ id: 'necessites', color: '#0A84FF' },
    { label: 'Nécessités', hint: 'Loyer, courses, transport, factures' },
    { label: 'Necessities', short: 'Needs', hint: 'Rent, groceries, transport, bills' }),
  bilingual({ id: 'securite', color: '#34C759' },
    { label: 'Sécurité', hint: 'Fonds d’urgence, épargne à long terme' },
    { label: 'Security', hint: 'Emergency fund, long-term savings' }),
  bilingual({ id: 'liberte', color: '#AF52DE' },
    { label: 'Liberté financière', short: 'Liberté', hint: 'Ton entreprise, tes investissements, tes projets' },
    { label: 'Financial freedom', short: 'Freedom', hint: 'Your business, your investments, your projects' }),
  bilingual({ id: 'education', color: '#00C7BE' },
    { label: 'Éducation', hint: 'Livres, formations, cours' },
    { label: 'Education', hint: 'Books, training, courses' }),
  bilingual({ id: 'plaisir', color: '#FF9500' },
    { label: 'Plaisir', hint: 'Restos, sorties, envies : à dépenser sans culpabilité' },
    { label: 'Fun', hint: 'Restaurants, outings, treats: to spend guilt-free' }),
  bilingual({ id: 'dons', color: '#FF2D55' },
    { label: 'Dons', hint: 'Associations, entraide' },
    { label: 'Giving', hint: 'Charities, helping others' }),
];

export const getJar = (id) => JARS.find((j) => j.id === id) || JARS[0];
export const jarName = (id) => getJar(id).short || getJar(id).label;

export const JAR_PRESETS = [
  bilingual({ id: 'classique', pcts: { necessites: 55, securite: 10, liberte: 10, education: 10, plaisir: 10, dons: 5 } },
    { label: '6 pots classiques', text: 'La méthode de référence, équilibrée.' },
    { label: 'Classic 6 jars', text: 'The reference method, balanced.' }),
  bilingual({ id: 'matelas', pcts: { necessites: 40, securite: 30, liberte: 5, education: 5, plaisir: 15, dons: 5 } },
    { label: 'Construire mon matelas', text: 'Priorité à la sécurité, le temps de se constituer une réserve.' },
    { label: 'Build my safety net', text: 'Security first, while you build a cushion.' }),
  bilingual({ id: '503020', pcts: { necessites: 50, securite: 10, liberte: 10, education: 0, plaisir: 30, dons: 0 } },
    { label: '50 / 30 / 20', text: 'Besoins, envies, épargne.' },
    { label: '50 / 30 / 20', text: 'Needs, wants, savings.' }),
];

export const DEFAULT_JARS = JAR_PRESETS[0].pcts;

/* ---------- Catégories : chacune puise dans un pot ---------- */

const category = (id, color, jar, fr, en) => bilingual({ id, color, jar }, { label: fr }, { label: en });

export const CATEGORIES = [
  category('sorties', '#FF9500', 'plaisir', 'Restos & livraisons', 'Restaurants & delivery'),
  category('courses', '#34C759', 'necessites', 'Courses', 'Groceries'),
  category('transport', '#007AFF', 'necessites', 'Transport', 'Transport'),
  category('logement', '#A2845E', 'necessites', 'Logement & factures', 'Housing & bills'),
  category('sante', '#5AC8FA', 'necessites', 'Santé', 'Health'),
  category('loisirs', '#AF52DE', 'plaisir', 'Loisirs', 'Leisure'),
  category('shopping', '#FF2D55', 'plaisir', 'Shopping', 'Shopping'),
  category('cadeaux', '#FFCC00', 'plaisir', 'Cadeaux & fêtes', 'Gifts & celebrations'),
  category('abonnements', '#5856D6', 'plaisir', 'Abonnements', 'Subscriptions'),
  category('education', '#00C7BE', 'education', 'Livres & formations', 'Books & courses'),
  category('dons', '#D4508A', 'dons', 'Dons', 'Donations'),
  category('autres', '#8E8E93', 'necessites', 'Autres', 'Other'),
];

export const INCOME_CATEGORY = category('revenus', '#30B0C7', undefined, 'Revenus', 'Income');

export const getCategory = (id) =>
  id === INCOME_CATEGORY.id ? INCOME_CATEGORY : CATEGORIES.find((c) => c.id === id) || CATEGORIES.at(-1);

export const categoryJar = (id) => CATEGORIES.find((c) => c.id === id)?.jar || 'necessites';

/* ---------- Monnaies ---------- */

const currency = (code, fr, en) => bilingual({ code }, { label: fr }, { label: en });

export const CURRENCIES = [
  currency('CAD', 'Dollar canadien', 'Canadian dollar'),
  currency('EUR', 'Euro', 'Euro'),
  currency('USD', 'Dollar américain', 'US dollar'),
  currency('CHF', 'Franc suisse', 'Swiss franc'),
  currency('GBP', 'Livre sterling', 'Pound sterling'),
  currency('XOF', 'Franc CFA (Afrique de l’Ouest)', 'CFA franc (West Africa)'),
  currency('XAF', 'Franc CFA (Afrique centrale)', 'CFA franc (Central Africa)'),
  currency('MAD', 'Dirham marocain', 'Moroccan dirham'),
  currency('TND', 'Dinar tunisien', 'Tunisian dinar'),
  currency('HTG', 'Gourde haïtienne', 'Haitian gourde'),
];

const REGION_CURRENCY = {
  CA: 'CAD', US: 'USD', CH: 'CHF', GB: 'GBP', MA: 'MAD', TN: 'TND', HT: 'HTG',
  FR: 'EUR', BE: 'EUR', LU: 'EUR', MC: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', PT: 'EUR', NL: 'EUR', AT: 'EUR', IE: 'EUR', FI: 'EUR', GR: 'EUR', RE: 'EUR', GP: 'EUR', MQ: 'EUR', GF: 'EUR', YT: 'EUR',
  SN: 'XOF', CI: 'XOF', BJ: 'XOF', BF: 'XOF', ML: 'XOF', NE: 'XOF', TG: 'XOF', GW: 'XOF',
  CM: 'XAF', GA: 'XAF', CG: 'XAF', TD: 'XAF', CF: 'XAF', GQ: 'XAF',
};

const CANADA_ZONES = /^America\/(Toronto|Montreal|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Glace_Bay|Goose_Bay|Whitehorse|Yellowknife|Iqaluit|Dawson|Dawson_Creek|Creston|Fort_Nelson|Swift_Current|Rankin_Inlet|Resolute|Cambridge_Bay|Inuvik|Atikokan|Blanc-Sablon|Thunder_Bay|Nipigon|Rainy_River)$/;
const ZONE_CURRENCY = [
  [/^Europe\/Zurich$/, 'CHF'],
  [/^Europe\/London$/, 'GBP'],
  [/^Europe\//, 'EUR'],
  [/^Africa\/(Dakar|Abidjan|Bamako|Ouagadougou|Niamey|Lome|Porto-Novo|Bissau)$/, 'XOF'],
  [/^Africa\/(Douala|Libreville|Brazzaville|Ndjamena|Bangui|Malabo)$/, 'XAF'],
  [/^Africa\/Casablanca$/, 'MAD'],
  [/^Africa\/Tunis$/, 'TND'],
  [/^America\/Port-au-Prince$/, 'HTG'],
  [/^Indian\/Reunion$/, 'EUR'],
  [/^America\/(Guadeloupe|Martinique|Cayenne)$/, 'EUR'],
];

/** Devine la monnaie d'après le fuseau horaire, puis la langue de l'appareil. */
export function detectCurrency() {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (CANADA_ZONES.test(zone)) return 'CAD';
    for (const [re, code] of ZONE_CURRENCY) if (re.test(zone)) return code;
  } catch {
    /* fuseau inconnu */
  }
  for (const lang of (typeof navigator !== 'undefined' && navigator.languages) || []) {
    const region = String(lang).split('-')[1]?.toUpperCase();
    if (region && REGION_CURRENCY[region]) return REGION_CURRENCY[region];
  }
  return 'EUR';
}

/* ---------- Comptes ---------- */

export const ACCOUNT_KINDS = [
  bilingual({ id: 'courant' }, { label: 'Compte courant' }, { label: 'Chequing account' }),
  bilingual({ id: 'epargne' }, { label: 'Épargne' }, { label: 'Savings' }),
  bilingual({ id: 'joint' }, { label: 'Compte joint' }, { label: 'Joint account' }),
  bilingual({ id: 'autre' }, { label: 'Autre' }, { label: 'Other' }),
];

export const accountKindLabel = (id) => ACCOUNT_KINDS.find((k) => k.id === id)?.label || L('Autre', 'Other');

export const uid = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);

/* ---------- État ---------- */

export function defaultState({ jars = DEFAULT_JARS, currency = 'EUR' } = {}) {
  const now = Date.now();
  return {
    version: 2,
    createdAt: now,
    updatedAt: now,
    startDate: todayISO(),
    settings: { payday: 1, claudeAdvice: false, currency, jars: { ...jars } },
    income: { fixed: 0 }, // revenu régulier mensuel, facultatif : sert au rappel du jour de paie
    accounts: [], // { id, name, kind, balance, balanceDate }
    charges: [], // { id, name, amount, day, category, accountId, since }
    annual: [], // { id, name, amount, month, jar }
    goals: [], // { id, name, target, saved, deadline, jar }
    transactions: [],
    // { id, type: expense|income|transfer, amount, date, description, createdAt,
    //   expense : category, jar?, planned?, provision?, auto?
    //   income : split { pot: montant }, splitMode 'pots' | id de pot
    //   transfer : from, to
    //   accountId, noBalance }
    postedCharges: {}, // « idCharge:AAAA-MM » → id de la transaction
    skipped: [], // { id, amount, category, jar, date, moved }
    learned: {}, // mot-clé → catégorie, appris des corrections
    profile: null, // résumé chiffré d'un relevé importé : { importedAt, months, incomeMonthly, monthly: { catégorie: montant } }
    dismissed: {}, // cartes refermées
  };
}

/** Complète un état ancien avec les champs ajoutés depuis. */
export function migrate(state) {
  const base = defaultState();
  const s = {
    ...base,
    ...state,
    settings: { ...base.settings, ...(state.settings || {}) },
    postedCharges: state.postedCharges || {},
    dismissed: state.dismissed || {},
  };
  if (!state.version || state.version < 2) {
    s.version = 2;
    s.settings.currency = state.settings?.currency || 'EUR';
    s.settings.jars = { ...DEFAULT_JARS };
    s.startDate ||= todayISO();
    for (const c of s.charges) c.since ||= s.startDate;
    for (const g of s.goals) g.jar ||= 'liberte';
    for (const a of s.annual) a.jar ||= 'plaisir';
  }
  return s;
}

export const isEmpty = (s) => !s.transactions.some((t) => t.type === 'income');
export const mainAccount = (s) => s.accounts.find((a) => a.kind === 'courant') || s.accounts[0] || null;

/* ---------- Suggestions (selon la monnaie, donc le pays) ---------- */

const SUGGESTED_ACCOUNTS = {
  fr: {
    CAD: [
      { name: 'Compte chèques', kind: 'courant' },
      { name: 'Compte épargne', kind: 'epargne' },
      { name: 'CELI', kind: 'epargne' },
      { name: 'Compte conjoint', kind: 'joint' },
    ],
    EUR: [
      { name: 'Compte courant', kind: 'courant' },
      { name: 'Livret A', kind: 'epargne' },
      { name: 'Compte joint', kind: 'joint' },
      { name: 'LDDS', kind: 'epargne' },
    ],
    other: [
      { name: 'Compte courant', kind: 'courant' },
      { name: 'Épargne', kind: 'epargne' },
      { name: 'Compte joint', kind: 'joint' },
    ],
  },
  en: {
    CAD: [
      { name: 'Chequing', kind: 'courant' },
      { name: 'Savings', kind: 'epargne' },
      { name: 'TFSA', kind: 'epargne' },
      { name: 'Joint account', kind: 'joint' },
    ],
    USD: [
      { name: 'Checking', kind: 'courant' },
      { name: 'Savings', kind: 'epargne' },
      { name: 'Joint account', kind: 'joint' },
    ],
    GBP: [
      { name: 'Current account', kind: 'courant' },
      { name: 'Savings', kind: 'epargne' },
      { name: 'ISA', kind: 'epargne' },
      { name: 'Joint account', kind: 'joint' },
    ],
    other: [
      { name: 'Current account', kind: 'courant' },
      { name: 'Savings', kind: 'epargne' },
      { name: 'Joint account', kind: 'joint' },
    ],
  },
};

// Le premier est le loyer : il passe le 1er.
const SUGGESTED_CHARGES = {
  fr: {
    CAD: ['Loyer', 'Hydro', 'Internet', 'Cellulaire', 'Assurance habitation', 'Transport en commun', 'Netflix', 'Spotify', 'Gym'],
    other: ['Loyer', 'Électricité', 'Internet', 'Téléphone', 'Assurance', 'Transports', 'Netflix', 'Spotify', 'Salle de sport'],
  },
  en: {
    CAD: ['Rent', 'Hydro', 'Internet', 'Cell phone', 'Tenant insurance', 'Transit pass', 'Netflix', 'Spotify', 'Gym'],
    other: ['Rent', 'Electricity', 'Internet', 'Phone', 'Insurance', 'Transit', 'Netflix', 'Spotify', 'Gym'],
  },
};

export function suggestions(kind, currency) {
  const lang = getLang();
  if (kind === 'accounts') return SUGGESTED_ACCOUNTS[lang][currency] || SUGGESTED_ACCOUNTS[lang].other;
  if (kind === 'charges') {
    return (SUGGESTED_CHARGES[lang][currency] || SUGGESTED_CHARGES[lang].other).map((name, i) => ({ name, day: i === 0 ? 1 : undefined }));
  }
  if (kind === 'annual') {
    return [
      { name: L('Noël', 'Christmas'), month: 12, jar: 'plaisir' },
      { name: L('Vacances', 'Vacation'), month: 7, jar: 'plaisir' },
      { name: L('Anniversaires', 'Birthdays'), jar: 'plaisir' },
      { name: L('Rentrée', 'Back to school'), month: 9, jar: 'necessites' },
      { name: L('Impôts', 'Taxes'), month: 4, jar: 'necessites' },
      { name: L('Mariages et fêtes', 'Weddings and parties'), jar: 'plaisir' },
      { name: L('Assurance auto', 'Car insurance'), jar: 'necessites' },
    ];
  }
  if (kind === 'goals') {
    return [
      { name: L('Matelas de sécurité', 'Emergency fund'), jar: 'securite' },
      { name: L('Créer mon entreprise', 'Start my business'), jar: 'liberte' },
      { name: L('Apport immobilier', 'Home down payment'), jar: 'liberte' },
      { name: L('Projet de couple', 'Couple project'), jar: 'liberte' },
      { name: L('Voyage', 'Trip'), jar: 'plaisir' },
    ];
  }
  return [];
}
