/* Aujourd'hui : le pot Plaisir en grand, les autres pots en un coup d'œil, la phrase du jour,
   et une seule zone de saisie qui comprend les dépenses, les revenus, les soldes et les questions. */

import { L, isEnglish } from '../lib/i18n.js';
import { h, icon, toast, countUp, openSheet, reducedMotion } from '../lib/dom.js';
import { money, money0, dayMonth, weekdayLong, todayISO, round2, plural, capitalize, parseISO, currencySymbol, getCurrency } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { getCategory, getJar, jarName, mainAccount, uid, JARS, categoryJar } from '../data/model.js';
import { makeTx, addTx, removeTx, makeTransfer, resplit } from '../data/ledger.js';
import { snapshot, insight, chargeKey } from '../logic/budget.js';
import { nextQuestion } from '../logic/nudges.js';
import { parse, joinTranscripts } from '../logic/parser.js';
import { advise, recordComment, claudePrompt } from '../logic/advisor.js';
import { txRow, categoryPicker, setCategory, sectionLabel, subView } from './common.js';
import { openEditor, listEditor } from './editors.js';
import { protectSheet } from './onboarding.js';
import { startImport } from './importer.js';
import { nav } from './nav.js';

const THINKING = () => L(
  ['Je regarde tes pots…', 'Je fais les comptes…', 'Je pèse le pour et le contre…'],
  ['Looking at your jars…', 'Running the numbers…', 'Weighing it up…'],
);

function examplesFor(s) {
  const first = s && !s.transactions.some((t) => t.type === 'income') ? [L(`Reçu ${money(1500)} de salaire`, `Got paid ${money(1500)}`)] : [];
  return [
    ...first,
    L(`${money(28)} Deliveroo`, `${money(28)} DoorDash`),
    L(`Je peux m’offrir un resto à ${money(40)} ?`, `Can I afford a ${money(40)} restaurant?`),
    L(`Reçu ${money(300)} de tutorat`, `Got ${money(300)} from tutoring`),
    L(`J’ai ${money(1243)} sur le compte chèques`, `I have ${money(1243)} in chequing`),
  ];
}

let card = null; // la réponse affichée ; survit aux changements d'onglet
let shownPlaisir = null;
let shownTiles = {}; // derniers montants affichés, pour faire rouler les chiffres
// Le moment signature : quand un revenu arrive, l'argent coule dans les pots, l'un après l'autre.
let pouring = false;
const POUR_STEP = 150; // ms entre deux pots
const pourDelay = (jarId) => (reducedMotion() ? 0 : JARS.findIndex((j) => j.id === jarId) * POUR_STEP);
let refreshView = null;
let composerEl = null;

function setCard(next) {
  card = next;
  refreshView?.();
  // La réponse doit se voir en entier, au-dessus de la zone de saisie.
  if (next) requestAnimationFrame(() => document.querySelector('.card-slot')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }));
}

export function todayView() {
  const hero = h('section', { class: 'hero', 'aria-label': L('Pot Plaisir', 'Fun jar') });
  const tiles = h('section', { class: 'jar-tiles', 'aria-label': L('Tes autres pots', 'Your other jars') });
  const prompt = h('div', { class: 'prompt-slot' });
  const tip = h('div', { class: 'insight-slot' });
  const slot = h('div', { class: 'card-slot', 'aria-live': 'polite' });
  const more = h('div', { class: 'more-slot' });
  const recent = h('section', { class: 'recent' });
  composerEl = composer(handle);

  const el = h('div', { class: 'view view-today' },
    h('header', { class: 'today-header' },
      h('p', { class: 'today-date', text: capitalize(weekdayLong(new Date())) }),
      syncPill()),
    hero, tiles, slot, prompt, tip, more, recent, composerEl);

  function refresh() {
    const s = vault.getState();
    if (!s) return;
    const snap = snapshot(s);
    renderHero(hero, snap);
    renderTiles(tiles, snap);
    pouring = false;
    renderPrompt(prompt, s, snap);
    renderInsight(tip, s, snap);
    renderCard(slot, s, snap);
    renderMore(more, s);
    renderRecent(recent, s);
    el.querySelector('.sync-pill')?.replaceWith(syncPill());
  }
  refreshView = refresh;
  refresh();
  return { el, refresh };
}

/* ---------- Haut de l'écran ---------- */

function syncPill() {
  const sync = vault.getSync();
  if (sync.status === 'needs-auth') {
    return h('button', {
      class: 'sync-pill',
      type: 'button',
      onclick: () => vault.syncNow({ interactive: true }).catch((e) => toast(e.message)),
    }, icon('cloud', 'icon icon-xs'), L('Reconnecter Drive', 'Reconnect Drive'));
  }
  if (sync.status === 'error') {
    return h('button', { class: 'sync-pill is-error', type: 'button', onclick: () => toast(sync.error) }, icon('cloud', 'icon icon-xs'), L('Drive : erreur', 'Drive: error'));
  }
  if (sync.status === 'syncing') return h('span', { class: 'sync-pill is-quiet' }, h('span', { class: 'spinner' }), L('Synchronisation', 'Syncing'));
  return h('span', { class: 'sync-pill', hidden: true });
}

/** Ne redessine que si quelque chose a changé (sinon une animation en cours serait coupée). */
function unchanged(el, key) {
  if (el.dataset.key === key && el.firstChild) return true;
  el.dataset.key = key;
  return false;
}

function renderHero(el, snap) {
  const pl = snap.jars.plaisir;
  const p = snap.period;
  if (unchanged(el, JSON.stringify([snap.empty, pl.available, pl.perDay, pl.out, p.end, p.daysElapsed]))) return;
  const value = h('p', { class: `hero-value${pl.available < 0 ? ' is-negative' : ''}` });
  const label = h('p', { class: 'hero-label' }, h('span', { class: 'hero-swatch', 'aria-hidden': 'true' }), L('Plaisir', 'Fun'));

  if (snap.empty) {
    el.replaceChildren(label, value,
      h('p', { class: 'hero-sub', text: L('Note ton premier revenu : je le répartis tout de suite dans tes 6 pots.', 'Note your first income: I’ll split it right away into your 6 jars.') }),
      h('button', { class: 'btn btn-tinted btn-inline hero-cta', type: 'button', onclick: () => composerEl?.fill(L('Reçu ', 'Got paid ')) }, L('Noter un revenu', 'Note an income')));
    value.textContent = money0(0);
    shownPlaisir = 0;
    return;
  }

  const spentRatio = pl.out + Math.max(0, pl.available) > 0 ? Math.min(1, pl.out / (pl.out + Math.max(0, pl.available))) : 0;
  const timeRatio = (p.daysElapsed) / p.daysTotal;
  const ahead = spentRatio > timeRatio + 0.05;

  el.replaceChildren(
    label,
    value,
    h('p', { class: 'hero-sub' },
      pl.available < 0
        ? h('span', { text: L(`À découvert de ${money0(-pl.available)}`, `${money0(-pl.available)} in the red`) })
        : h('span', {}, h('strong', { text: money(pl.perDay) }), L(' par jour', ' a day')),
      h('span', { class: 'sep', text: ' · ' }),
      L(`jusqu’au ${dayMonth(p.end)}`, `until ${dayMonth(p.end)}`)),
    h('div', { class: `meter${ahead ? ' is-ahead' : ''}`, role: 'img', 'aria-label': L(`${Math.round(spentRatio * 100)} % du pot dépensé, ${Math.round(timeRatio * 100)} % de la période écoulée`, `${Math.round(spentRatio * 100)}% of the jar spent, ${Math.round(timeRatio * 100)}% of the period gone`) },
      h('span', { class: 'meter-fill', style: { width: `${spentRatio * 100}%` } }),
      h('span', { class: 'meter-mark', style: { left: `${timeRatio * 100}%` } })));

  const from = shownPlaisir ?? 0;
  shownPlaisir = pl.available;
  if (pouring && pl.available > from) {
    value.textContent = money0(from);
    setTimeout(() => {
      label.classList.add('is-pouring');
      countUp(value, from, pl.available, money0, 700);
    }, pourDelay('plaisir'));
  } else {
    countUp(value, from, pl.available, money0, from === 0 ? 900 : 600);
  }
}

function renderTiles(el, snap) {
  if (unchanged(el, JARS.map((j) => snap.jars[j.id].available).join('|'))) return;
  el.replaceChildren(
    ...JARS.filter((j) => j.id !== 'plaisir').map((j) => {
      const to = snap.jars[j.id].available;
      const from = shownTiles[j.id] ?? to;
      shownTiles[j.id] = to;
      const value = h('span', { class: `jar-tile-value${to < 0 ? ' is-negative' : ''}`, text: money0(from) });
      const tile = h('button', { class: 'jar-tile', type: 'button', style: { '--jar': j.color }, onclick: () => nav.go('pots') },
        h('span', { class: 'jar-tile-name' }, h('span', { class: 'jar-dot', 'aria-hidden': 'true' }), j.short || j.label),
        value);
      if (pouring && to > from) {
        setTimeout(() => {
          tile.classList.add('is-filling');
          countUp(value, from, to, money0, 700);
        }, pourDelay(j.id));
      } else {
        countUp(value, from, to, money0, 500);
      }
      return tile;
    }));
}

/** La bonne question au bon moment (logic/nudges.js) : une seule, qui se règle en une touche. */
function renderPrompt(el, s, snap) {
  const q = nextQuestion(s, snap);
  if (unchanged(el, q ? [q.key, q.title, q.line].join('|') : '')) return;
  if (!q) return el.replaceChildren();
  const dismiss = () => vault.update((st) => { st.dismissed[q.key] = todayISO(); });
  const act = () => {
    const p = q.primary;
    if (p.action === 'payday') recordIncome({ amount: p.amount, description: L('Paie', 'Pay'), category: 'revenus' });
    if (p.action === 'note') composerEl?.fill('');
    if (p.action === 'balance') {
      // Le curseur se place là où taper le montant : « J’ai | $ sur… », « I have $| in… ».
      const sym = currencySymbol(getCurrency());
      if (isEnglish()) composerEl?.fill(`I have ${sym} in ${p.accountName}`, `I have ${sym}`.length);
      else composerEl?.fill(`J’ai  ${sym} sur ${p.accountName}`, 'J’ai '.length);
    }
    if (p.action === 'pots') nav.go('pots');
    if (p.action !== 'payday') dismiss();
  };
  el.replaceChildren(
    h('article', { class: 'card answer appear prompt-card' },
      h('div', { class: 'answer-head' }, icon('sparkle', 'icon spark'), h('h2', { class: 'answer-title', text: q.title })),
      h('p', { class: 'answer-line', text: q.line }),
      h('div', { class: 'card-actions' },
        q.primary && h('button', { class: 'btn btn-primary', type: 'button', onclick: act }, q.primary.label),
        h('button', { class: `btn ${q.primary ? 'btn-tinted' : 'btn-plain'}`, type: 'button', onclick: dismiss }, q.secondary.label))));
}

function renderInsight(el, s, snap) {
  const text = insight(s, snap);
  if (text) el.replaceChildren(h('p', { class: 'insight' }, icon('sparkle', 'icon spark'), h('span', { text })));
  else el.replaceChildren();
}

/** « Rends-moi plus précis » : ce qui rend l'outil plus juste, à faire quand on veut. */
function renderMore(el, s) {
  const items = [
    { done: Boolean(s.profile), title: L('Importer un relevé bancaire', 'Import a bank statement'), sub: L('Je repère tes revenus, tes charges et tes habitudes.', 'I spot your income, your charges and your habits.'), icon: 'doc', run: startImport },
    { done: s.charges.length > 0, title: L('Ajouter tes charges fixes', 'Add your fixed charges'), sub: L('Loyer, forfaits, abonnements : comptés tout seuls.', 'Rent, phone plans, subscriptions: counted automatically.'), icon: 'repeat', run: () => nav.push(subView(L('Charges fixes', 'Fixed charges'), L('Elles sont prises sur leur pot le jour où elles passent.', 'They come out of their jar on the day they go out.'), () => listEditor('charges'), L('Aujourd’hui', 'Today'))) },
    { done: s.goals.length > 0, title: L('Fixer un objectif', 'Set a goal'), sub: L('Ton matelas de sécurité, ton entreprise…', 'Your emergency fund, your business…'), icon: 'target', run: () => openEditor('goals', null, { name: L('Matelas de sécurité', 'Emergency fund'), jar: 'securite' }) },
    { done: vault.isProtected(), title: L('Protéger ton budget', 'Protect your budget'), sub: L('Mot de passe et clé de secours.', 'Password and recovery key.'), icon: 'lock', run: () => protectSheet() },
  ];
  const left = items.filter((i) => !i.done);
  if (!left.length || s.dismissed?.more) return el.replaceChildren();
  el.replaceChildren(
    h('section', { class: 'more' },
      h('div', { class: 'section-head' },
        sectionLabel(L('Rends-moi plus précis', 'Make me more accurate')),
        h('button', { class: 'link', type: 'button', onclick: () => vault.update((st) => { st.dismissed.more = true; }) }, L('Masquer', 'Hide'))),
      h('div', { class: 'group' },
        left.map((i) =>
          h('button', { class: 'row', type: 'button', onclick: i.run },
            h('span', { class: 'row-icon' }, icon(i.icon)),
            h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: i.title }), h('span', { class: 'row-sub', text: i.sub })),
            icon('chevronRight', 'icon chevron'))))));
}

function renderRecent(el, s) {
  const items = [...s.transactions].sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);
  if (!items.length) return el.replaceChildren();
  el.replaceChildren(
    h('div', { class: 'section-head' },
      sectionLabel(L('Récemment', 'Recent')),
      h('button', { class: 'link', type: 'button', onclick: () => nav.go('history') }, L('Tout voir', 'See all'))),
    h('div', { class: 'group' }, items.map((t) => txRow(t, s))));
}

/* ---------- Saisie ---------- */

function composer(onSubmit) {
  const input = h('input', {
    class: 'composer-input',
    type: 'text',
    autocomplete: 'off',
    enterkeyhint: 'send',
    'aria-label': L('Une dépense, un revenu, un solde ou une question', 'An expense, an income, a balance or a question'),
  });
  const examples = examplesFor(vault.getState());
  const hint = h('span', { class: 'composer-hint', 'aria-hidden': 'true', text: examples[0] });
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = Recognition ? h('button', { class: 'composer-mic', type: 'button', 'aria-label': L('Dicter', 'Dictate') }, icon('mic')) : null;
  const send = h('button', { class: 'composer-send', type: 'submit', 'aria-label': L('Envoyer', 'Send') }, icon('arrowUp'));

  const form = h('form', {
    class: 'composer',
    onsubmit: (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      sync();
      input.blur();
      onSubmit(text);
    },
  }, h('div', { class: 'composer-field' }, hint, input), mic, send);

  const sync = () => form.classList.toggle('has-text', input.value.trim() !== '');
  input.addEventListener('input', sync);

  // Les exemples défilent doucement dans la zone vide.
  let i = 0;
  const timer = setInterval(() => {
    if (!form.isConnected) return clearInterval(timer);
    if (form.classList.contains('has-text')) return;
    hint.classList.add('is-fading');
    setTimeout(() => {
      i = (i + 1) % examples.length;
      hint.textContent = examples[i];
      hint.classList.remove('is-fading');
    }, 300);
  }, 4200);

  if (mic) {
    let rec = null;
    mic.addEventListener('click', () => {
      if (rec) return rec.stop();
      rec = new Recognition();
      const cur = vault.getState()?.settings.currency;
      rec.lang = isEnglish() ? ({ CAD: 'en-CA', GBP: 'en-GB', USD: 'en-US' }[cur] || 'en-US') : cur === 'CAD' ? 'fr-CA' : 'fr-FR';
      rec.interimResults = true;
      let finalText = '';
      rec.onresult = (e) => {
        const text = joinTranscripts([...e.results].map((r) => r[0].transcript));
        input.value = text;
        sync();
        if (e.results[e.results.length - 1].isFinal) finalText = text;
      };
      rec.onerror = (e) =>
        toast(e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? L('Accès au micro refusé.', 'Microphone access denied.')
          : e.error === 'no-speech' ? L('Je n’ai rien entendu.', 'I didn’t hear anything.') : L('Dictée indisponible.', 'Dictation unavailable.'));
      rec.onend = () => {
        rec = null;
        form.classList.remove('is-listening');
        if (finalText.trim()) form.requestSubmit();
      };
      form.classList.add('is-listening');
      try {
        rec.start();
      } catch {
        rec = null;
        form.classList.remove('is-listening');
      }
    });
  }
  // Prépare la saisie ; « caret » place le curseur (par exemple là où écrire le montant).
  form.fill = (text, caret = text.length) => { input.value = text; sync(); input.focus(); input.setSelectionRange(caret, caret); };
  return form;
}

function handle(text) {
  const s = vault.getState();
  const req = parse(text, s);
  if (req.intent === 'unknown') return setCard({ type: 'hint' });
  if (req.intent === 'expense') return recordExpense(req);
  if (req.intent === 'income') return recordIncome(req);
  if (req.intent === 'balance') return recalibrate(req);

  setCard({ type: 'thinking' });
  const delay = reducedMotion() ? 150 : 900 + Math.random() * 700;
  setTimeout(() => {
    const st = vault.getState();
    if (!st) return;
    setCard({ type: 'verdict', req, result: advise(st, snapshot(st), req) });
  }, delay);
}

function recordExpense(req, { force = false } = {}) {
  const s = vault.getState();
  const charge = req.chargeId && s.charges.find((c) => c.id === req.chargeId);
  if (charge && !force) {
    const posted = s.postedCharges[chargeKey(charge, parseISO(req.date || todayISO()))];
    if (posted && s.transactions.some((t) => t.id === posted)) return setCard({ type: 'duplicate', req, name: charge.name });
  }
  const tx = makeTx(s, 'expense', force ? { ...req, chargeId: null } : req);
  vault.update((st) => addTx(st, tx));
  setCard({ type: 'recorded', txId: tx.id });
}

function recordIncome(req) {
  const tx = makeTx(vault.getState(), 'income', req);
  pouring = true;
  vault.update((st) => addTx(st, tx));
  setCard({ type: 'income', txId: tx.id });
}

function skip(req, jar) {
  const id = uid();
  vault.update((st) => st.skipped.push({ id, amount: req.amount, category: req.category, jar, date: todayISO(), moved: false }));
  setCard({ type: 'skipped', skippedId: id, amount: req.amount, jar });
}

function recalibrate(req) {
  const s = vault.getState();
  const account = s.accounts.find((a) => a.id === req.accountId) || mainAccount(s);
  if (!account) {
    const name = s.settings.currency === 'CAD' ? L('Compte chèques', 'Chequing') : L('Compte courant', s.settings.currency === 'USD' ? 'Checking' : 'Current account');
    vault.update((st) => st.accounts.push({ id: uid(), name, kind: 'courant', balance: req.amount, balanceDate: todayISO() }));
    return setCard({ type: 'balance', created: true, accountName: name, amount: req.amount });
  }
  const diff = round2((account.balance || 0) - req.amount);
  const accountId = account.id;
  vault.update((st) => {
    const a = st.accounts.find((x) => x.id === accountId);
    a.balance = req.amount;
    a.balanceDate = todayISO();
  });
  setCard({ type: 'balance', accountId, accountName: account.name, amount: req.amount, diff });
}

/* ---------- Cartes de réponse ---------- */

function renderCard(slot, s, snap) {
  if (card && card.txId && !s.transactions.some((t) => t.id === card.txId)) card = null; // supprimée ailleurs
  if (!card) return slot.replaceChildren();
  if (card.el && card.el.isConnected && !card.dirty) return; // pas de nouvelle animation inutile
  if (card.el && !card.dirty) return slot.replaceChildren(card.el);
  const el = buildCard(s, snap);
  if (!el) {
    card = null;
    return slot.replaceChildren();
  }
  card.el = el;
  card.dirty = false;
  slot.replaceChildren(el);
}

function close() {
  return h('button', { class: 'card-close', type: 'button', 'aria-label': L('Fermer', 'Close'), onclick: () => setCard(null) }, icon('x'));
}

function reveal(i) {
  return { animationDelay: `${120 + i * 90}ms` };
}

function doneCard(title, line) {
  return h('article', { class: 'card answer appear' }, close(),
    h('div', { class: 'answer-head' }, h('span', { class: 'check' }, icon('check')), h('h2', { class: 'answer-title', text: title })),
    line && h('p', { class: 'answer-line', text: line }));
}

function buildCard(s, snap) {
  switch (card.type) {
    case 'thinking':
      return thinkingCard();
    case 'hint':
      return h('article', { class: 'card answer appear' }, close(),
        h('h2', { class: 'answer-title', text: L('Il me manque un montant.', 'I need an amount.') }),
        h('p', { class: 'answer-line', text: L('Essaie par exemple :', 'Try for example:') }),
        h('ul', { class: 'examples' }, examplesFor(s).map((x) => h('li', { text: L(`« ${x} »`, `“${x}”`) }))));
    case 'recorded':
      return recordedCard(s, snap);
    case 'duplicate':
      return h('article', { class: 'card answer appear' }, close(),
        h('h2', { class: 'answer-title', text: L('Déjà compté ce mois-ci.', 'Already counted this month.') }),
        h('p', { class: 'answer-line', text: L(`« ${card.name} » est une charge fixe : je l’ai prise sur son pot le jour où elle est passée.`, `“${card.name}” is a fixed charge: I took it from its jar on the day it went out.`) }),
        h('div', { class: 'card-actions' },
          h('button', { class: 'btn btn-tinted', type: 'button', onclick: () => setCard(null) }, L('D’accord', 'OK')),
          h('button', { class: 'btn btn-plain', type: 'button', onclick: () => recordExpense(card.req, { force: true }) }, L('La noter quand même', 'Note it anyway'))));
    case 'verdict':
      return verdictCard(s);
    case 'skipped':
      return skippedCard(s);
    case 'income':
      return incomeCard(s);
    case 'balance':
      return balanceCard();
    case 'done':
      return doneCard(card.title, card.line);
    default:
      return null;
  }
}

function thinkingCard() {
  const steps = THINKING();
  const label = h('span', { class: 'shimmer', text: steps[0] });
  let i = 0;
  const timer = setInterval(() => {
    if (!label.isConnected) return clearInterval(timer);
    i = (i + 1) % steps.length;
    label.classList.add('is-fading');
    setTimeout(() => {
      label.textContent = steps[i];
      label.classList.remove('is-fading');
    }, 200);
  }, 700);
  return h('article', { class: 'card answer thinking appear' }, icon('sparkle', 'icon spark is-spinning'), label);
}

function recordedCard(s, snap) {
  const tx = s.transactions.find((t) => t.id === card.txId);
  if (!tx) return null;
  const cat = getCategory(tx.category);
  const jarId = tx.jar || categoryJar(tx.category);
  const account = s.accounts.length > 1 ? s.accounts.find((a) => a.id === tx.accountId) : null;
  return h('article', { class: 'card answer appear' }, close(),
    h('div', { class: 'answer-head' },
      h('span', { class: 'check' }, icon('check')),
      h('h2', { class: 'answer-title', text: L(`${money(tx.amount)} notés`, `${money(tx.amount)} noted`) })),
    h('p', { class: 'answer-line', text: recordComment(s, snap, tx) }),
    h('div', { class: 'chips wrap answer-chips' },
      h('button', {
        class: 'chip',
        type: 'button',
        onclick: () => categoryPicker(tx.category, (c) => { card.dirty = true; setCategory(tx.id, c); }),
      }, h('span', { class: 'dot', style: { background: cat.color } }), `${cat.label} · ${jarName(jarId)}`),
      account && h('span', { class: 'chip is-static', text: account.name }),
      h('button', {
        class: 'chip chip-plain',
        type: 'button',
        onclick: () => { vault.update((st) => removeTx(st, tx.id)); setCard({ type: 'done', title: L('Annulé.', 'Undone.') }); },
      }, L('Annuler', 'Undo'))));
}

function verdictCard(s) {
  const { req, result } = card;
  const cat = getCategory(req.category);
  const jar = result.jar || req.jar;
  const positive = result.verdict === 'ok';
  const actions = result.verdict === 'unknown'
    ? [
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => composerEl?.fill(L('Reçu ', 'Got paid ')) }, L('Noter un revenu', 'Note an income')),
        h('button', { class: 'btn btn-tinted', type: 'button', onclick: () => recordExpense(req) }, L('Noter la dépense', 'Note the expense')),
      ]
    : positive
      ? [
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => recordExpense(req) }, L('Je le fais', 'I’ll do it')),
          h('button', { class: 'btn btn-tinted', type: 'button', onclick: () => skip(req, jar) }, L('Finalement non', 'Actually, no')),
        ]
      : [
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => skip(req, jar) }, L('J’y renonce', 'I’ll pass')),
          h('button', { class: 'btn btn-tinted', type: 'button', onclick: () => recordExpense(req) }, L('Je le fais quand même', 'I’ll do it anyway')),
        ];

  let i = 0;
  return h('article', { class: `card answer verdict verdict-${result.verdict} appear` }, close(),
    h('p', { class: 'verdict-ask' }, h('span', { class: 'verdict-dot', 'aria-hidden': 'true' }), `${money(req.amount)} · ${req.description || cat.label}${jar ? L(` · pot ${jarName(jar)}`, ` · ${jarName(jar)} jar`) : ''}`),
    h('h2', { class: 'verdict-title', text: result.title }),
    result.lines.map((line) => h('p', { class: 'answer-line reveal', style: reveal(i++), text: line })),
    result.suggestion && h('p', { class: 'suggestion reveal', style: reveal(i++), text: result.suggestion }),
    h('div', { class: 'card-actions reveal', style: reveal(i++) }, actions),
    s.settings.claudeAdvice && result.verdict !== 'unknown' &&
      h('button', { class: 'ask-claude reveal', style: reveal(i++), type: 'button', onclick: () => askClaude(req, result) },
        icon('sparkle', 'icon spark'), L('Demander l’avis de Claude', 'Ask Claude')));
}

function skippedCard(s) {
  const k = s.skipped.find((x) => x.id === card.skippedId);
  const jar = card.jar || 'plaisir';
  const target = jar === 'securite' ? 'liberte' : 'securite';
  const move = () => {
    vault.update((st) => {
      addTx(st, makeTransfer(jar, target, card.amount, L('Renoncement mis de côté', 'Skipped purchase set aside')));
      const x = st.skipped.find((y) => y.id === card.skippedId);
      if (x) x.moved = true;
    });
    setCard({ type: 'done', title: L(`${money(card.amount)} mis en ${jarName(target)}.`, `${money(card.amount)} put in ${jarName(target)}.`), line: L('L’argent que tu ne dépenses pas travaille pour toi.', 'The money you don’t spend works for you.') });
  };
  return h('article', { class: 'card answer appear' }, close(),
    h('div', { class: 'answer-head' }, h('span', { class: 'check is-green' }, icon('check')), h('h2', { class: 'answer-title', text: L('Bien joué.', 'Well played.') })),
    h('p', { class: 'answer-line', text: L(`${money(card.amount)} restent dans ton pot ${jarName(jar)}.`, `${money(card.amount)} stays in your ${jarName(jar)} jar.`) }),
    k && !k.moved && h('div', { class: 'card-actions' },
      h('button', { class: 'btn btn-tinted', type: 'button', onclick: move }, L(`Les mettre en ${jarName(target)}`, `Put it in ${jarName(target)}`))));
}

/** La répartition d'un revenu : la barre se remplit pot après pot, les montants roulent en même temps. */
function splitBar(split) {
  const parts = JARS.filter((j) => split[j.id] > 0);
  return [
    h('div', { class: 'stack-bar split-bar', role: 'img', 'aria-label': parts.map((j) => `${j.label} ${money(split[j.id])}`).join(', ') },
      parts.map((j) => h('span', { class: 'pour', style: { flexGrow: String(split[j.id]), background: j.color, animationDelay: `${pourDelay(j.id)}ms` } }))),
    h('ul', { class: 'legend split-legend' },
      parts.map((j) => {
        const value = h('span', { class: 'legend-value', text: money(0) });
        // Les centimes n'apparaissent qu'au montant final.
        const final = split[j.id];
        setTimeout(() => countUp(value, 0, final, (v) => (v === final ? money(final) : money0(v)), 600), pourDelay(j.id));
        return h('li', {}, h('span', { class: 'dot', style: { background: j.color } }), h('span', { class: 'legend-label', text: j.short || j.label }), value);
      })),
  ];
}

function incomeCard(s) {
  const tx = s.transactions.find((t) => t.id === card.txId);
  if (!tx) return null;
  const single = tx.splitMode && tx.splitMode !== 'pots';
  const change = (mode) => {
    card.dirty = true;
    pouring = true;
    vault.update((st) => {
      const t = st.transactions.find((x) => x.id === tx.id);
      if (t) resplit(st, t, mode);
    });
  };
  const pickJar = () =>
    openSheet((closeSheet) =>
      h('div', { class: 'sheet-body' },
        h('h2', { class: 'sheet-title', text: L('Tout sur un seul pot', 'All in one jar') }),
        h('div', { class: 'group' },
          JARS.map((j) =>
            h('button', { class: 'row', type: 'button', onclick: () => { change(j.id); closeSheet(); } },
              h('span', { class: 'dot', style: { background: j.color } }),
              h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: j.label }), h('span', { class: 'row-sub', text: j.hint }))))),
        h('button', { class: 'btn btn-plain', type: 'button', onclick: closeSheet }, L('Annuler', 'Cancel'))));

  return h('article', { class: 'card answer appear' }, close(),
    h('div', { class: 'answer-head' },
      h('span', { class: 'check is-green' }, icon('check')),
      h('h2', { class: 'answer-title', text: single ? L(`${money(tx.amount)} mis en ${jarName(tx.splitMode)}`, `${money(tx.amount)} put in ${jarName(tx.splitMode)}`) : L(`${money(tx.amount)} répartis`, `${money(tx.amount)} split`) })),
    !single && splitBar(tx.split),
    single && h('p', { class: 'answer-line', text: getJar(tx.splitMode).hint }),
    h('div', { class: 'chips wrap answer-chips' },
      single
        ? h('button', { class: 'chip', type: 'button', onclick: () => change('pots') }, L('Répartir selon mes pots', 'Split by my jars'))
        : h('button', { class: 'chip', type: 'button', onclick: pickJar }, L('Tout sur un seul pot', 'All in one jar')),
      h('button', {
        class: 'chip chip-plain',
        type: 'button',
        onclick: () => { vault.update((st) => removeTx(st, tx.id)); setCard({ type: 'done', title: L('Annulé.', 'Undone.') }); },
      }, L('Annuler', 'Undo'))));
}

function balanceCard() {
  const c = card;
  if (c.created) {
    return h('article', { class: 'card answer appear' }, close(),
      h('div', { class: 'answer-head' }, h('span', { class: 'check' }, icon('check')), h('h2', { class: 'answer-title', text: L(`${c.accountName} : ${money(c.amount)}`, `${c.accountName}: ${money(c.amount)}`) })),
      h('p', { class: 'answer-line', text: L('Compte créé. Redonne-moi ton solde de temps en temps : je repère ce qui n’a pas été noté.', 'Account created. Give me your balance now and then: I’ll spot what wasn’t noted.') }));
  }
  const lines = [];
  const actions = [];
  if (Math.abs(c.diff) < 1) {
    lines.push(L('Pile ce que j’avais. Rien n’a échappé au suivi.', 'Exactly what I had. Nothing slipped through.'));
  } else if (c.diff > 0) {
    lines.push(L(`Il manque ${money(c.diff)} par rapport à ce que j’ai noté : des dépenses ont échappé au suivi.`, `${money(c.diff)} is missing compared with what I noted: some spending slipped through.`));
    actions.push(h('button', {
      class: 'btn btn-primary',
      type: 'button',
      onclick: () => {
        const s = vault.getState();
        const tx = makeTx(s, 'expense', { amount: c.diff, category: 'autres', jar: 'plaisir', description: L('Dépenses non notées', 'Unnoted spending'), accountId: c.accountId, noBalance: true });
        vault.update((st) => addTx(st, tx));
        setCard({ type: 'done', title: L(`${money(c.diff)} pris sur ton pot Plaisir.`, `${money(c.diff)} taken from your Fun jar.`), line: L('Les petites dépenses oubliées sont presque toujours des envies.', 'Small forgotten expenses are almost always treats.') });
      },
    }, L('Les prendre sur mon Plaisir', 'Take it from my Fun')));
  } else {
    lines.push(L(`Tu as ${money(-c.diff)} de plus que prévu. Un revenu non noté ?`, `You have ${money(-c.diff)} more than expected. An unnoted income?`));
    actions.push(h('button', {
      class: 'btn btn-tinted',
      type: 'button',
      onclick: () => {
        const s = vault.getState();
        const tx = makeTx(s, 'income', { amount: -c.diff, description: L('Revenu non noté', 'Unnoted income'), accountId: c.accountId, noBalance: true });
        vault.update((st) => addTx(st, tx));
        setCard({ type: 'income', txId: tx.id });
      },
    }, L('Le répartir dans mes pots', 'Split it into my jars')));
  }
  return h('article', { class: 'card answer appear' }, close(),
    h('div', { class: 'answer-head' }, h('span', { class: 'check' }, icon('check')), h('h2', { class: 'answer-title', text: L(`${c.accountName} : ${money(c.amount)}`, `${c.accountName}: ${money(c.amount)}`) })),
    lines.map((l, i) => h('p', { class: 'answer-line reveal', style: reveal(i), text: l })),
    actions.length > 0 && h('div', { class: 'card-actions reveal', style: reveal(lines.length) }, actions));
}

/* ---------- Avis de Claude (copier-coller, avec l'abonnement de l'utilisateur) ---------- */

function askClaude(req, result) {
  const s = vault.getState();
  const text = claudePrompt(s, snapshot(s), req, result);
  openSheet((closeSheet) => {
    const box = h('textarea', { class: 'input prompt-box', rows: '11', spellcheck: 'false', 'aria-label': L('Texte envoyé à Claude', 'Text sent to Claude') });
    box.value = text;
    return h('div', { class: 'sheet-body' },
      h('h2', { class: 'sheet-title', text: L('Demander à Claude', 'Ask Claude') }),
      h('p', { class: 'sheet-text', text: L('Voici exactement ce qui sera copié : des chiffres, sans nom de compte, sans description, sans historique. Tu peux le modifier.', 'Here is exactly what will be copied: numbers, no account names, no descriptions, no history. You can edit it.') }),
      box,
      h('div', { class: 'stack' },
        h('button', {
          class: 'btn btn-primary',
          type: 'button',
          onclick: () => {
            navigator.clipboard.writeText(box.value).catch(() => {});
            window.open('https://claude.ai/new', '_blank', 'noopener');
            toast(L('Copié. Colle-le dans Claude.', 'Copied. Paste it into Claude.'));
            closeSheet();
          },
        }, L('Copier et ouvrir Claude', 'Copy and open Claude')),
        h('button', { class: 'btn btn-plain', type: 'button', onclick: closeSheet }, L('Annuler', 'Cancel'))),
      h('p', { class: 'fine', text: L(`Utilise ton abonnement Claude habituel : aucun coût en plus. ${plural(text.split('\n').length, 'ligne', 'lignes')}, rien d’autre.`, `Uses your usual Claude subscription: no extra cost. ${plural(text.split('\n').length, 'line', 'lines')}, nothing else.`) }));
  });
}
