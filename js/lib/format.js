/* Formatage et dates.
   La monnaie se règle une fois (setCurrency) ; les montants suivent ensuite la langue :
   « 1 234,56 $ », « 28 € », « 3 000 F CFA » en français, « $1,234.56 », « €28 » en anglais.
   Les dates métier sont des chaînes ISO « AAAA-MM-JJ », toujours lues en heure locale. */

import { getLang, onLang, L } from './i18n.js';

// Mise en forme des nombres propre à chaque monnaie et à chaque langue (« 1 234,56 $ » ou « $1,234.56 » au Canada).
const LOCALE = {
  fr: { CAD: 'fr-CA', USD: 'fr-CA', EUR: 'fr-FR', CHF: 'fr-CH', GBP: 'fr-FR', XOF: 'fr-SN', XAF: 'fr-CM', MAD: 'fr-MA', TND: 'fr-TN', HTG: 'fr-HT' },
  en: { CAD: 'en-CA', USD: 'en-US', EUR: 'en-IE', CHF: 'en-CH', GBP: 'en-GB', XOF: 'en-SN', XAF: 'en-CM', MAD: 'en-MA', TND: 'en-TN', HTG: 'en-HT' },
};
const localeFor = (code) => LOCALE[getLang()][code] || (getLang() === 'en' ? 'en-CA' : 'fr-FR');
/** La locale des dates : celle du Canada, comme la monnaie par défaut. */
export const dateLocale = () => (getLang() === 'en' ? 'en-CA' : 'fr-FR');

let currency = 'EUR';
let fmt;
let fmt0;

function build() {
  const locale = localeFor(currency);
  const opts = { style: 'currency', currency };
  try {
    fmt = new Intl.NumberFormat(locale, opts);
    fmt0 = new Intl.NumberFormat(locale, { ...opts, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  } catch {
    fmt = new Intl.NumberFormat('fr-FR', opts);
    fmt0 = new Intl.NumberFormat('fr-FR', { ...opts, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }
}
build();
onLang(() => {
  build();
  buildDates();
});

export function setCurrency(code) {
  if (!code || code === currency) return;
  currency = code;
  build();
}

export const getCurrency = () => currency;

/** Le symbole seul : « $ », « € », « F CFA ». */
export function currencySymbol(code = currency) {
  const f = code === currency ? fmt0 : new Intl.NumberFormat(localeFor(code), { style: 'currency', currency: code, maximumFractionDigits: 0 });
  return f.formatToParts(0).find((p) => p.type === 'currency')?.value || code;
}

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const noNegZero = (n) => (Object.is(n, -0) ? 0 : n);

/** « 28 $ » ou « 28,50 $ » (« $28.50 » en anglais) : les centimes seulement quand il y en a. */
export function money(n) {
  const v = noNegZero(round2(n));
  return Number.isInteger(v) ? fmt0.format(v) : fmt.format(v);
}

/** Arrondi à l'unité, pour les grands chiffres. */
export const money0 = (n) => fmt0.format(noNegZero(Math.round(Number(n) || 0)));

/** « + 300 € » ou « − 28 € » (vrai signe moins). */
export const signed = (n) => (n < 0 ? '−\u00a0' : '+\u00a0') + money(Math.abs(n));

/** Lit un montant saisi : « 28,50 », « 1 243 », « 12 $ », « 1,243.50 ». Renvoie null si vide, NaN si invalide. */
export function parseMoney(input) {
  let s = String(input ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(/[^\d,.\-]/g, '');
  if (s === '') return String(input ?? '').trim() === '' ? null : NaN;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  const sep = Math.max(lastComma, lastDot);
  if (sep >= 0) {
    const decimals = s.length - sep - 1;
    const both = lastComma >= 0 && lastDot >= 0;
    if (both || decimals <= 2) s = s.slice(0, sep).replace(/[.,]/g, '') + '.' + s.slice(sep + 1);
    else s = s.replace(/[.,]/g, ''); // « 1,243 » ou « 1.243 » : séparateur de milliers
  }
  const n = Number(s);
  return Number.isFinite(n) ? round2(n) : NaN;
}

/* ---------- Dates ---------- */

const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseISO(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export const midnight = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const todayISO = () => toISO(new Date());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const daysBetween = (a, b) => Math.round((midnight(b) - midnight(a)) / 86_400_000);
export const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();

const asDate = (d) => (typeof d === 'string' ? parseISO(d) : d);
let fmtDayMonth;
let fmtWeekday;
let fmtMonthYear;
let fmtMonth;
function buildDates() {
  const loc = dateLocale();
  fmtDayMonth = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long' });
  fmtWeekday = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long' });
  fmtMonthYear = new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric' });
  fmtMonth = new Intl.DateTimeFormat(loc, { month: 'long' });
}
buildDates();

// « 1er décembre », comme on l'écrit en français. En anglais : « December 1 ».
const firstOf = (text) => (getLang() === 'fr' ? text.replace(/(^|\s)1(\s)/, '$11er$2') : text);
export const dayMonth = (d) => firstOf(fmtDayMonth.format(asDate(d)));
export const weekdayLong = (d) => firstOf(fmtWeekday.format(asDate(d)));
export const monthYear = (d) => fmtMonthYear.format(asDate(d));

/** Le nom du mois (1 à 12), en minuscules en français : « mars », « March ». */
export const monthName = (m) => fmtMonth.format(new Date(2026, m - 1, 1));

/** « Aujourd'hui », « Hier » ou « Lundi 14 décembre ». */
export function dayLabel(iso) {
  const diff = daysBetween(parseISO(iso), new Date());
  if (diff === 0) return L("Aujourd'hui", 'Today');
  if (diff === 1) return L('Hier', 'Yesterday');
  return capitalize(weekdayLong(iso));
}

/* ---------- Texte ---------- */

export const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** « 0 jour », « 2 jours » en français ; « 0 days », « 1 day » en anglais. */
export const plural = (n, one, many) => `${n} ${(getLang() === 'en' ? n === 1 : n <= 1) ? one : many}`;
const enOrdinal = (n) => {
  const t = n % 100;
  const suffix = t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${n}${suffix}`;
};
/** « 2e fois », « 2nd time ». */
export const ordinal = (n) => (getLang() === 'en' ? enOrdinal(n) : n === 1 ? '1re' : `${n}e`);
/** Le jour du mois : « 1er », « 2 » en français, « 1st », « 2nd » en anglais. */
export const dayOrdinal = (n) => (getLang() === 'en' ? enOrdinal(n) : n === 1 ? '1er' : String(n));

/** Minuscules, sans accents ni apostrophes typographiques : pour comparer des textes. */
export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
