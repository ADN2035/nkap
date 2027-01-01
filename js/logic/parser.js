/* Compréhension de la saisie libre, sans IA, en français comme en anglais (quelle que soit la langue choisie).

   « 28 € Deliveroo », « $28 DoorDash »                              → dépense
   « Je peux m'offrir un resto à 40 € ? », « Can I afford $60 sushi? » → question au copilote
   « Reçu 300 € de prime », « Got paid $1,500 »                       → revenu
   « J'ai 1 243 € sur le compte courant », « I have $1,243 in chequing » → recalage du solde */

import { normalize, capitalize, round2 } from '../lib/format.js';
import { getCategory, mainAccount, categoryJar, JARS } from '../data/model.js';
import { L } from '../lib/i18n.js';

const KEYWORDS = {
  sorties: [
    'deliveroo', 'uber eats', 'ubereats', 'just eat', 'doordash', 'door dash', 'skip the dishes', 'skipthedishes',
    'resto', 'restau', 'restaurant', 'mcdo', 'mcdonald', 'burger king', 'kfc', 'pizza', 'pizzas', 'sushi', 'sushis',
    'kebab', 'tacos', 'burger', 'bar', 'cafe', 'starbucks', 'tim hortons', 'tim', 'timmies', 'second cup', 'subway',
    'a&w', 'st-hubert', 'st hubert', 'poutine', 'shawarma', 'ramen', 'pho', 'brunch', 'livraison', 'dejeuner', 'diner',
    'souper', 'bistrot', 'brasserie', 'apero', 'verre', 'boulangerie', 'sandwich', 'takeaway', 'a emporter', 'poke',
    'thai', 'chinois', 'indien', 'bouffe',
    'lunch', 'dinner', 'breakfast', 'coffee', 'takeout', 'take out', 'delivery', 'food', 'fast food', 'drinks', 'beer',
    'pub', 'biere', 'bieres', 'vin', 'bakery', 'diner', 'eating out', 'chinese', 'indian', 'mexican', 'wings', 'bubble tea',
  ],
  courses: [
    'courses', 'epicerie', 'carrefour', 'leclerc', 'auchan', 'lidl', 'aldi', 'monoprix', 'franprix', 'intermarche',
    'super u', 'picard', 'supermarche', 'marche', 'biocoop', 'naturalia', 'iga', 'maxi', 'provigo', 'super c',
    'loblaws', 'sobeys', 'costco', 'walmart', 'no frills', 'food basics', 'adonis', 'metro plus', 'depanneur',
    'groceries', 'grocery', 'supermarket', 'market', 'whole foods', 'trader joe', 'safeway', 'kroger', 'tesco',
    'sainsbury', 'farm boy', 'convenience store',
  ],
  transport: [
    'uber', 'lyft', 'bolt', 'taxi', 'sncf', 'train', 'tgv', 'ouigo', 'via rail', 'essence', 'carburant', 'plein',
    'peage', 'navigo', 'ratp', 'metro', 'bus', 'stm', 'opus', 'ttc', 'presto', 'exo', 'rtc', 'bixi', 'communauto',
    'parking', 'stationnement', 'blablacar', 'velib', 'trottinette', 'avion', 'esso', 'shell', 'petro-canada',
    'petro canada', 'ultramar',
    'gas', 'fuel', 'gas station', 'toll', 'transit', 'subway', 'flight', 'plane', 'car wash', 'scooter', 'cab',
  ],
  logement: [
    'loyer', 'hydro', 'hydro-quebec', 'hydro quebec', 'edf', 'engie', 'electricite', 'gaz', 'eau', 'internet',
    'box', 'free', 'orange', 'sfr', 'bouygues', 'videotron', 'bell', 'rogers', 'telus', 'fizz', 'fido', 'koodo',
    'virgin', 'freedom', 'cogeco', 'cellulaire', 'telephone', 'forfait', 'assurance', 'assurance habitation',
    'travaux', 'bricolage', 'leroy merlin', 'castorama', 'rona', 'reno-depot', 'menage', 'buanderie',
    'rent', 'electricity', 'power bill', 'water bill', 'phone bill', 'cell phone', 'phone', 'insurance',
    'tenant insurance', 'home insurance', 'repairs', 'hardware', 'home depot', 'laundry', 'cleaning', 'utilities', 'bill',
  ],
  sante: [
    'pharmacie', 'medecin', 'docteur', 'dentiste', 'opticien', 'kine', 'physio', 'osteo', 'psy', 'clinique',
    'analyses', 'lunettes', 'jean coutu', 'pharmaprix', 'shoppers', 'uniprix', 'familiprix', 'proxim', 'massotherapie',
    'pharmacy', 'drugstore', 'doctor', 'dentist', 'optometrist', 'glasses', 'clinic', 'therapy', 'therapist',
    'medicine', 'prescription', 'massage', 'walgreens', 'cvs', 'boots',
  ],
  loisirs: [
    'cinema', 'cine', 'concert', 'jeu', 'jeux', 'steam', 'playstation', 'fnac', 'musee', 'theatre', 'spectacle',
    'expo', 'bowling', 'soiree', 'festival', 'match', 'billet', 'billets', 'sortie',
    'movie', 'movies', 'cinema', 'game', 'games', 'museum', 'theater', 'theatre', 'show', 'tickets', 'ticket',
    'party', 'night out', 'outing',
  ],
  shopping: [
    'zara', 'h&m', 'amazon', 'vetement', 'vetements', 'chaussures', 'baskets', 'souliers', 'shein', 'decathlon',
    'ikea', 'apple', 'sephora', 'uniqlo', 'nike', 'adidas', 'vinted', 'jean', 'manteau', 'veste', 'dollarama',
    'canadian tire', 'winners', 'simons', 'best buy', 'sport chek', 'aritzia',
    'clothes', 'clothing', 'shoes', 'sneakers', 'jacket', 'coat', 'jeans', 'dress', 'mall', 'target', 'gadget',
    'headphones', 'makeup',
  ],
  cadeaux: ['cadeau', 'cadeaux', 'anniversaire', 'noel', 'mariage', 'fete', 'fleurs', 'naissance'],
  abonnements: [
    'netflix', 'spotify', 'disney', 'prime video', 'amazon prime', 'deezer', 'abonnement', 'canal', 'icloud',
    'youtube premium', 'crave', 'apple music', 'chatgpt', 'claude', 'gym', 'salle de sport', 'econofitness',
    'energie cardio', 'nautilus', 'xbox',
    'gift', 'gifts', 'present', 'birthday', 'christmas', 'wedding', 'flowers', 'baby shower', 'anniversary',
    'subscription', 'membership', 'apple tv', 'hbo', 'max', 'paramount', 'gym membership',
  ],
  education: [
    'livre', 'livres', 'audible', 'kindle', 'formation', 'formations', 'cours', 'udemy', 'coursera', 'masterclass',
    'renaud-bray', 'renaud bray', 'archambault', 'indigo', 'chapters', 'universite', 'frais de scolarite', 'manuel',
    'conference', 'atelier', 'mentorat', 'coaching', 'ebook',
    'book', 'books', 'course', 'courses', 'training', 'class', 'classes', 'tuition', 'textbook', 'workshop',
    'seminar', 'audiobook', 'barnes',
  ],
  dons: [
    'don', 'dons', 'donne', 'greenpeace', 'unicef', 'croix-rouge', 'croix rouge', 'centraide', 'quete', 'dime',
    'offrande', 'eglise', 'mosquee', 'zakat', 'association', 'charite', 'msf', 'medecins sans frontieres',
    'banque alimentaire', 'moisson',
    'donation', 'donate', 'donated', 'charity', 'church', 'tithe', 'offering', 'mosque', 'food bank', 'red cross',
    'fundraiser', 'gofundme',
  ],
};

// Mots-clés triés du plus long au plus court : « uber eats » gagne sur « uber ».
const KEYWORD_LIST = Object.entries(KEYWORDS)
  .flatMap(([category, words]) => words.map((w) => ({ w, category })))
  .sort((a, b) => b.w.length - a.w.length);

const QUESTION_RE =
  /\?|\b(je peux|puis[- ]je|est[- ]ce que|je vais|j'aimerais|je voudrais|j'ai envie|envie d|ca passe|je m'offre|m'offrir|je me fais|devrais[- ]je|je devrais|raisonnable|ok pour|me permettre|can i|could i|should i|may i|am i able|afford|is it ok|is it okay|worth it|thinking of|thinking about|i want to|i'd like|i would like|i'm going to|treat myself)\b/;
const INCOME_RE =
  /^\s*\+|\b(recu|touche|salaire|paie|prime|bonus|bourse|tutorat|pourboires?|vendu|vente|gagne|encaisse|virement recu|depot|rembourse par|remboursement|ristourne|honoraires|freelance|allocations?|chomage|assurance emploi|retour d'impot|received|got paid|get paid|paid me|paycheck|paycheque|payday|salary|wages?|scholarship|tutoring|tips|sold|earned|refund|refunded|deposit|deposited|cashback|tax return)\b/;
const SPEND_RE = /\b(depense|depenses|paye|payee|achete|achetee|commande|offert|donne|spent|spend|paid|bought|ordered|gave)\b/;
const HOLDING_RE = /\b(j'ai|il me reste|il reste|il y a|i have|i've got|i got|there is|there's|i still have)\b/;
const PLACE_RE = /\b(sur|dans|on|in|left)\b/;
const ACCOUNT_WORD_RE = /\b(compte|livret|banque|ldd|ldds|lep|pel|cc|joint|conjoint|cheques|celi|reer|epargne|account|chequing|checking|savings|tfsa|rrsp|isa|bank)\b/;

// Mots retirés en début et en fin de description.
const EDGE_WORDS = new Set(
  (
    "je j' j'ai ai tu il on est-ce est ce que qu' peux puis-je puis vais voudrais aimerais devrais " +
    'envie ca passe ok pour un une des de du d\' le la les l\' au aux a chez en sur dans avec ' +
    "depense depenses paye payee achete achetee commande commander acheter m'acheter offrir m'offrir " +
    "m'offre me fais faire prendre prends pris recu touche euro euros eur e € $ dollar dollars cad usd piasses " +
    "franc francs fcfa cfa chf dh dirham dirhams mon ma mes soir matin midi " +
    "hier aujourd'hui demain maintenant raisonnable ? " +
    "i i'm i've can could should may am able afford want would like to it is ok okay a an the at for on in of " +
    "with from my buy buying get getting got spent spend paid pay bought ordered order received treat myself " +
    "go going have today yesterday tonight now this some worth"
  ).split(' ')
);

const CURRENCY_WORDS = '€|\\$|£|\\b(?:euros?|eur|dollars?|cad|usd|piasses?|piastres?|francs?|f ?cfa|cfa|chf|dh|dirhams?|gourdes?)\\b';
const AMOUNT_RE = new RegExp(
  `(\\$\\s?)?(\\d{1,3}(?:[ .,\\u00a0\\u202f]\\d{3})+(?!\\d)|\\d+)(?:[.,](\\d{1,2}))?(?!\\d)\\s*(${CURRENCY_WORDS})?`,
  'gi'
);

function findAmount(text) {
  const matches = [];
  for (const m of text.matchAll(AMOUNT_RE)) {
    const int = m[2].replace(/[ .,\u00a0\u202f]/g, '');
    const value = round2(Number(`${int}.${m[3] || 0}`));
    if (value > 0) matches.push({ value, hasCurrency: Boolean(m[1] || m[4]), index: m.index, length: m[0].length });
  }
  if (!matches.length) return null;
  return matches.find((x) => x.hasCurrency) || matches.at(-1);
}

/** À la dictée, « 12 dollars 50 » s'écrit « 12 $ 50 » : les centimes sont recollés au montant. */
const joinCents = (text) => text.replace(new RegExp(`(?<![.,]\\d*)(\\d)\\s*(${CURRENCY_WORDS})\\s*(\\d{2})(?![\\d.,%])(?=\\s|$)`, 'i'), '$1,$3 $2');

const hasWord = (haystack, word) => ` ${haystack} `.includes(` ${word} `);

function extractDescription(text, amount) {
  const without = amount ? text.slice(0, amount.index) + ' ' + text.slice(amount.index + amount.length) : text;
  const tokens = without
    .replace(/[?!;:,+]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const isEdge = (t) => EDGE_WORDS.has(normalize(t));
  while (tokens.length && isEdge(tokens[0])) tokens.shift();
  while (tokens.length && isEdge(tokens.at(-1))) tokens.pop();
  return capitalize(tokens.join(' ').replace(/\.$/, '').slice(0, 80));
}

/** Clé d'apprentissage : le premier mot significatif de la description (souvent le commerçant). */
export function learnKey(description) {
  const words = normalize(description).split(' ').filter((w) => w.length >= 3 && !EDGE_WORDS.has(w));
  return words[0] || null;
}

export function guessCategory(text, learned = {}) {
  // « restaurant? » ou « sushi, » : la ponctuation collée ne doit pas cacher le mot.
  // « l'épicerie », « d'essence » : l'article élidé non plus (fréquent à la dictée).
  const norm = text.replace(/[?!.,;:()"“”«»]+/g, ' ').replace(/(^|\s)[ldj]['’]/g, '$1').replace(/\s+/g, ' ').trim();
  for (const [key, category] of Object.entries(learned)) if (hasWord(norm, key)) return category;
  for (const { w, category } of KEYWORD_LIST) if (hasWord(norm, w)) return category;
  return 'autres';
}

function matchAccount(norm, s) {
  const byName = s.accounts.find((a) => normalize(a.name).length >= 2 && norm.includes(normalize(a.name)));
  if (byName) return byName.id;
  if (/\b(livret|epargne|savings|tfsa|celi)\b/.test(norm)) return s.accounts.find((a) => a.kind === 'epargne')?.id || null;
  if (/\b(joint|conjoint)\b/.test(norm)) return s.accounts.find((a) => a.kind === 'joint')?.id || null;
  return null;
}

const matchByName = (norm, list) => list.find((x) => normalize(x.name).length >= 3 && hasWord(norm, normalize(x.name)))?.id || null;

/** « Reçu 300 $ pour mon matelas » : un revenu destiné à un pot précis (par son nom ou celui d'un objectif). */
function matchJar(norm, s) {
  const goal = s.goals.find((g) => normalize(g.name).length >= 3 && (norm.includes(normalize(g.name)) || norm.includes(normalize(g.name).split(' ').find((w) => w.length >= 5) || '\u0000')));
  if (goal) return goal.jar || 'liberte';
  const jar = JARS.find((j) => j.names.some((n) => hasWord(norm, normalize(n))));
  return jar?.id || null;
}

/** Morceaux d'une dictée. Chrome sous Android répète parfois tout le début à chaque morceau :
    un morceau qui reprend le précédent le remplace, au lieu de doubler le montant. */
export function joinTranscripts(parts) {
  let text = '';
  for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
    text = part.toLowerCase().startsWith(text.toLowerCase()) ? part : `${text} ${part}`;
  }
  return text;
}

export function parse(text, s) {
  text = joinCents(text);
  const norm = normalize(text);
  const amount = findAmount(text);
  const accountId = matchAccount(norm, s);

  let intent;
  const spending = SPEND_RE.test(norm);
  const isBalance =
    !spending &&
    (/\b(solde|balance)\b/.test(norm) ||
      (HOLDING_RE.test(norm) && PLACE_RE.test(norm) && (accountId || ACCOUNT_WORD_RE.test(norm))));
  if (isBalance) intent = 'balance';
  else if (QUESTION_RE.test(norm)) intent = 'question';
  else if (INCOME_RE.test(norm)) intent = 'income';
  else intent = 'expense';

  if (!amount) return { intent: 'unknown', text };

  const description = extractDescription(text, amount);
  const category = guessCategory(norm, s.learned);
  return {
    intent,
    text,
    amount: amount.value,
    description: description || (intent === 'income' ? L('Revenu', 'Income') : getCategory(category).label),
    category,
    jar: categoryJar(category),
    toJar: intent === 'income' && /\b(pour|sur|dans|vers|for|to|into|towards)\b/.test(norm) ? matchJar(norm, s) : null,
    accountId: accountId || (intent === 'balance' ? mainAccount(s)?.id || null : null),
    chargeId: intent === 'expense' || intent === 'question' ? matchByName(norm, s.charges) : null,
    annualId: intent === 'expense' || intent === 'question' ? matchByName(norm, s.annual) : null,
  };
}
