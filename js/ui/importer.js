/* Import d'un relevé bancaire : lu sur l'appareil, jamais envoyé, jamais conservé.
   On en tire des propositions (charges, revenu régulier) et quelques totaux par catégorie. */

import { L } from '../lib/i18n.js';
import { h, icon, openSheet, toast, reducedMotion } from '../lib/dom.js';
import { money, money0, dayMonth, plural, normalize, todayISO, dayOrdinal } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { getCategory, uid, getJar, jarName, categoryJar } from '../data/model.js';
import { pdfLines, textLines } from '../lib/pdf.js';
import { readStatement, csvLines, analyze } from '../logic/statement.js';
import { requireProtection } from './onboarding.js';
import { sectionLabel } from './common.js';

const READING = () => L(
  ['Je lis ton relevé…', 'Je repère tes revenus…', 'Je cherche tes abonnements…', 'Je fais les totaux…'],
  ['Reading your statement…', 'Spotting your income…', 'Looking for your subscriptions…', 'Adding things up…'],
);

export function startImport() {
  requireProtection(L('Un relevé bancaire est sensible. Protège d’abord ton budget par un mot de passe : tout ce que j’en tire sera chiffré.', 'A bank statement is sensitive. Protect your budget with a password first: everything I take from it will be encrypted.'), openImport);
}

async function linesFrom(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return pdfLines(await file.arrayBuffer());
  const text = await file.text();
  return name.endsWith('.csv') || (text.split('\n')[0].match(/[;,]/g) || []).length >= 3 ? csvLines(text) : textLines(text);
}

function openImport() {
  openSheet((close) => {
    const body = h('div', { class: 'sheet-body' });
    const input = h('input', { type: 'file', accept: '.pdf,.csv,.txt,application/pdf,text/csv,text/plain', hidden: true });
    const error = h('p', { class: 'form-error', role: 'alert' });
    const paste = h('textarea', { class: 'input prompt-box', rows: '6', placeholder: L('Colle ici le texte de ton relevé', 'Paste your statement’s text here'), 'aria-label': L('Texte du relevé', 'Statement text'), hidden: true });
    const analyzeBtn = h('button', { class: 'btn btn-tinted', type: 'button', hidden: true }, L('Analyser ce texte', 'Analyze this text'));

    const run = async (getLines) => {
      error.textContent = '';
      body.replaceChildren(reading());
      const started = Date.now();
      try {
        const lines = await getLines();
        const ops = readStatement(lines);
        const result = analyze(ops, { learned: vault.getState().learned });
        // Laisser le temps de voir que ça réfléchit, sans faire attendre.
        const wait = reducedMotion() ? 0 : Math.max(0, 1400 - (Date.now() - started));
        await new Promise((r) => setTimeout(r, wait));
        if (!result) throw new Error(L('Je n’ai trouvé aucune opération datée dans ce relevé.', 'I found no dated transactions in this statement.'));
        body.replaceChildren(...results(result, close));
      } catch (e) {
        body.replaceChildren(...pick());
        error.textContent = e.message || L('Lecture impossible.', 'Can’t read it.');
      }
    };

    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (f) run(() => linesFrom(f));
    });
    analyzeBtn.addEventListener('click', () => {
      const text = paste.value;
      if (!text.trim()) return;
      run(async () => ((text.split('\n')[0].match(/[;,]/g) || []).length >= 3 ? csvLines(text) : textLines(text)));
    });

    const pick = () => [
      h('div', { class: 'sheet-icon' }, icon('doc')),
      h('h2', { class: 'sheet-title', text: L('Importer un relevé', 'Import a statement') }),
      h('p', { class: 'sheet-text', text: L('Le relevé PDF de ta banque (ou un fichier CSV). Je le lis sur cet appareil : il n’est envoyé nulle part, et il n’est pas conservé.', 'Your bank’s PDF statement (or a CSV file). I read it on this device: it isn’t sent anywhere, and it isn’t kept.') }),
      h('div', { class: 'stack' },
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => input.click() }, L('Choisir un fichier', 'Choose a file')),
        input,
        h('button', {
          class: 'btn btn-plain',
          type: 'button',
          onclick: (e) => { paste.hidden = false; analyzeBtn.hidden = false; e.currentTarget.hidden = true; paste.focus(); },
        }, L('Ou coller le texte du relevé', 'Or paste the statement’s text')),
        paste,
        analyzeBtn,
        error,
        h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))),
      h('p', { class: 'fine', text: L('Plus le relevé couvre de mois, mieux je repère ce qui revient. Deux ou trois mois, c’est idéal.', 'The more months it covers, the better I spot what repeats. Two or three months is ideal.') }),
    ];

    body.append(...pick());
    return body;
  });
}

function reading() {
  const steps = READING();
  const label = h('span', { class: 'shimmer', text: steps[0] });
  let i = 0;
  const timer = setInterval(() => {
    if (!label.isConnected) return clearInterval(timer);
    i = (i + 1) % steps.length;
    label.textContent = steps[i];
  }, 650);
  return h('div', { class: 'reading' }, icon('sparkle', 'icon spark is-spinning'), label);
}

function results(r, close) {
  const s = vault.getState();
  const existing = new Set(s.charges.map((c) => normalize(c.name)));
  const charges = r.charges.map((c) => ({ ...c, selected: !existing.has(normalize(c.name)), duplicate: existing.has(normalize(c.name)) }));
  // Le revenu régulier, c'est la somme des sources qui reviennent ; le jour de paie, celui d'un versement mensuel.
  const paycheck = r.regularMonthly > 0 && !(s.income?.fixed > 0)
    ? { monthly: r.regularMonthly, day: r.paycheck?.day || null, selected: true }
    : null;

  const check = (item, title, sub, value) => {
    const box = h('input', { type: 'checkbox', class: 'checkbox', checked: item.selected, disabled: item.duplicate });
    box.addEventListener('change', () => (item.selected = box.checked));
    return h('label', { class: 'row check-line' },
      box,
      h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: title }), sub && h('span', { class: 'row-sub', text: sub })),
      value && h('span', { class: 'row-value', text: value }));
  };

  const pcts = s.settings.jars;
  const needs = r.shares.necessites;
  const advice = needs === null
    ? null
    : needs + 5 < pcts.necessites
      ? L(`Tes nécessités pèsent ${needs} % de tes revenus, et ton pot en prévoit ${pcts.necessites} %. Tu peux le baisser et épargner davantage.`, `Your necessities take ${needs}% of your income, and your jar plans ${pcts.necessites}%. You can lower it and save more.`)
      : needs > pcts.necessites + 5
        ? L(`Tes nécessités pèsent ${needs} % de tes revenus, plus que les ${pcts.necessites} % de ton pot. Il faudra soit l’augmenter, soit réduire une charge.`, `Your necessities take ${needs}% of your income, more than your jar’s ${pcts.necessites}%. You’ll need to raise it or cut a charge.`)
        : L(`Tes nécessités pèsent ${needs} % de tes revenus : ton pot (${pcts.necessites} %) est bien réglé.`, `Your necessities take ${needs}% of your income: your jar (${pcts.necessites}%) is well set.`);

  const apply = h('button', { class: 'btn btn-primary', type: 'button' }, L('Ajouter à mon budget', 'Add to my budget'));
  apply.addEventListener('click', () => {
    const chosen = charges.filter((c) => c.selected && !c.duplicate);
    vault.update((st) => {
      for (const c of chosen) {
        st.charges.push({ id: uid(), name: c.name, amount: c.amount, day: c.day, category: c.category, accountId: null, since: todayISO() });
      }
      if (paycheck?.selected) {
        st.income.fixed = paycheck.monthly;
        if (paycheck.day) st.settings.payday = paycheck.day;
      }
      // Seuls des totaux sont gardés : ni opération, ni description, ni numéro.
      st.profile = { importedAt: Date.now(), months: r.months, incomeMonthly: r.incomeMonthly, monthly: r.monthly };
    });
    close();
    toast(chosen.length ? L(`${plural(chosen.length, 'charge ajoutée', 'charges ajoutées')}. Je les compterai le jour venu.`, `${plural(chosen.length, 'charge added', 'charges added')}. I’ll count them on the day.`) : L('Ton profil est à jour.', 'Your profile is up to date.'));
  });

  return [
    h('h2', { class: 'sheet-title', text: L(`J’ai lu ${plural(r.count, 'opération', 'opérations')}`, `I read ${plural(r.count, 'transaction', 'transactions')}`) }),
    h('p', { class: 'sheet-text', text: L(`Du ${dayMonth(r.from)} au ${dayMonth(r.to)}${r.months > 1 ? `, soit ${r.months} mois` : ''}. Voici ce que j’en retiens.`, `From ${dayMonth(r.from)} to ${dayMonth(r.to)}${r.months > 1 ? `, so ${r.months} months` : ''}. Here’s what I take from it.`) }),

    sectionLabel(L('Tes revenus', 'Your income')),
    h('div', { class: 'group' },
      h('div', { class: 'row' },
        h('span', { class: 'row-main' },
          h('span', { class: 'row-title', text: L(`Environ ${money0(r.incomeMonthly)} par mois`, `About ${money0(r.incomeMonthly)} a month`) }),
          h('span', { class: 'row-sub', text: r.incomeSources.slice(0, 4).map((x) => `${x.name} ${money0(x.monthly)}`).join(' · ') }))),
      paycheck && check(paycheck, L(`Compter ${money0(paycheck.monthly)} de revenu régulier`, `Count ${money0(paycheck.monthly)} as regular income`),
        paycheck.day ? L(`Le ${dayOrdinal(paycheck.day)} du mois, je te demanderai si ta paie est arrivée`, `On the ${dayOrdinal(paycheck.day)} of the month, I’ll ask whether your pay has arrived`) : L('Pour estimer tes pots avant que l’argent arrive', 'To estimate your jars before the money arrives'), null)),

    charges.length > 0 && sectionLabel(L('Charges et abonnements', 'Charges and subscriptions')),
    charges.length > 0 && h('div', { class: 'group' },
      charges.map((c) => check(c, c.name, c.duplicate ? L('Déjà dans tes charges', 'Already in your charges') : L(`Le ${dayOrdinal(c.day)} · pot ${jarName(categoryJar(c.category))}`, `On the ${dayOrdinal(c.day)} · ${jarName(categoryJar(c.category))} jar`), money(c.amount)))),

    sectionLabel(L('Tes habitudes, par mois', 'Your habits, per month')),
    h('div', { class: 'group' },
      r.categories.slice(0, 6).map((c) => {
        const cat = getCategory(c.id);
        const share = r.incomeMonthly > 0 ? L(` · ${Math.round((c.amount / r.incomeMonthly) * 100)} %`, ` · ${Math.round((c.amount / r.incomeMonthly) * 100)}%`) : '';
        return h('div', { class: 'row' },
          h('span', { class: 'dot', style: { background: cat.color } }),
          h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: cat.label }), h('span', { class: 'row-sub', text: L(`Pot ${getJar(cat.jar).label}${share}`, `${getJar(cat.jar).label} jar${share}`) })),
          h('span', { class: 'row-value', text: money0(c.amount) }));
      })),
    advice && h('p', { class: 'insight sheet-insight' }, icon('sparkle', 'icon spark'), h('span', { text: advice })),

    h('div', { class: 'stack' }, apply, h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))),
    h('p', { class: 'fine', text: L('Le relevé n’est pas conservé. Je garde seulement tes totaux par catégorie, chiffrés, pour comparer tes mois.', 'The statement isn’t kept. I only keep your totals per category, encrypted, to compare your months.') }),
  ].filter(Boolean);
}
