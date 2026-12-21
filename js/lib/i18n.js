/* Langue de l'interface : français ou anglais.

   Chaque texte affiché s'écrit dans les deux langues, à l'endroit où il sert : L('Vas-y.', 'Go for it.').
   La langue est devinée d'après l'appareil, puis gardée sur l'appareil (ce n'est pas une donnée sensible,
   et il la faut avant d'ouvrir le coffre, pour l'accueil et le verrou). */

export const LANGS = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
];

const KEY = 'nkap.lang';
const listeners = new Set();

function stored() {
  try {
    return globalThis.localStorage?.getItem(KEY) || null;
  } catch {
    return null;
  }
}

/** Le français pour un appareil réglé en français, l'anglais sinon. */
export function detectLang() {
  const langs = (typeof navigator !== 'undefined' && (navigator.languages?.length ? navigator.languages : [navigator.language])) || [];
  for (const l of langs) {
    const code = String(l || '').slice(0, 2).toLowerCase();
    if (code === 'fr') return 'fr';
    if (code === 'en') return 'en';
  }
  return langs.length ? 'en' : 'fr';
}

let lang = ['fr', 'en'].includes(stored()) ? stored() : detectLang();

export const getLang = () => lang;
export const isEnglish = () => lang === 'en';

export function setLang(code, { remember = true } = {}) {
  if (!['fr', 'en'].includes(code)) return;
  if (remember) {
    try {
      globalThis.localStorage?.setItem(KEY, code);
    } catch {
      /* stockage indisponible : la langue vaut pour cette visite */
    }
  }
  if (code === lang) return;
  lang = code;
  if (typeof document !== 'undefined') document.documentElement.lang = code;
  for (const fn of listeners) fn(code);
}

/** Appelé à chaque changement de langue (formats de nombres et de dates). */
export const onLang = (fn) => listeners.add(fn);

/** Le texte dans la langue courante. */
export const L = (fr, en) => (lang === 'en' ? en : fr);
