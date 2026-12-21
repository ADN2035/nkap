# Nkap

> Savoir, avant de dépenser.

Application web installable (PWA) de budget personnel, en HTML, CSS et JavaScript pur (modules ES), sans dépendance ni étape de build. Chaque revenu est réparti dans **6 pots** (méthode des pots, pourcentages réglables). Les données sont **chiffrées sur l'appareil** et stockées localement (IndexedDB), et en option dans le **Google Drive** de l'utilisateur. Un **copilote exigeant**, fondé sur des règles locales, donne son avis avant un achat. Un **relevé bancaire** (PDF ou CSV) peut être importé et analysé sur l'appareil. L'interface existe en **français et en anglais**.

*Nkap* veut dire « argent » au Cameroun (le nom s'appelait d'abord « Mon Budget »). La vision produit est dans [docs/vision.md](docs/vision.md), la **ligne éditoriale** (voix, mots, proactivité, signes de vie, visuel) dans [docs/editorial.md](docs/editorial.md) : la suivre pour tout texte affiché. L'ancienne version (formulaire, historique, graphique) est archivée en local dans `archive/v0/`, hors du dépôt : ne pas la modifier.

## Lancer
- Il faut un serveur HTTP : les modules ES, le service worker et WebCrypto ne marchent pas en `file://`.
- Serveur local : `npm start` (ou `python3 -m http.server 8790`), puis http://localhost:8790.
- Google Drive est désactivé tant que `GOOGLE_CLIENT_ID` est vide dans `js/config.js`. Pour l'activer, suivre [docs/google-drive.md](docs/google-drive.md).

## Fichiers
```
README.md, README.fr.md  présentation du dépôt GitHub (anglais, français), captures dans docs/screenshots/
LICENSE                  MIT
package.json             aucune dépendance : `npm test` (node --test) et `npm start` (serveur local)
.github/workflows/       tests à chaque envoi (GitHub Actions)
tests/                   tests Node (*.test.mjs) et relevé inventé (fixtures/releve-exemple.pdf|txt|csv)
.nojekyll                GitHub Pages sert les fichiers tels quels
index.html               page unique (CSP stricte), charge js/main.js
manifest.webmanifest     installation sur l'écran d'accueil
sw.js                    hors connexion : réseau d'abord, cache en secours (liste ASSETS à tenir à jour)
icons/                   icône SVG (six pots) + PNG 180/192/512 (carrés, iOS arrondit lui-même ; PNG refaits avec `qlmanage -t -s N`)
css/app.css              tout le style
docs/                    vision.md, editorial.md, google-drive.md
js/
  main.js                démarrage : ouverture auto, puis accueil / verrou / mise en place / appli
  config.js              GOOGLE_CLIENT_ID, APP_VERSION
  lib/
    i18n.js              langue (fr / en) : L(fr, en), getLang(), setLang(), onLang(), detectLang()
    format.js            monnaie (setCurrency), montants et dates selon la langue (« 1er », « 1st »), monthName(), normalize(), parseMoney()
    dom.js               h(), icon(), openSheet(), confirmSheet(), toast(), countUp(), busy()
    idb.js               clé-valeur IndexedDB
    crypto.js            coffre : PBKDF2 + AES-GCM, clé de secours, coffre local sans mot de passe
    pdf.js               texte d'un PDF sans bibliothèque (Flate, ObjStm, ToUnicode) → lignes et colonnes
  data/
    model.js             pots (JARS, modèles), catégories → pot, monnaies, état par défaut, migrate(), suggestions
    ledger.js            makeTx / makeTransfer / addTx / removeTx / updateTx / resplit / postDueCharges
    vault.js             état en mémoire, enregistrement chiffré, synchro Drive, abonnements onChange
    drive.js             API Google Drive (scope drive.file)
  logic/
    budget.js            période de paie, répartition (splitIncome), soldes des pots, charges à venir, réserves, snapshot, insight()
    parser.js            compréhension de la saisie libre, apprentissage des catégories
    advisor.js           copilote par règles (juge sur le pot), phrase après saisie, texte pour Claude
    nudges.js            la question proactive du moment (paie, étape d'objectif, soir, week-end, recalage)
    statement.js         lecture d'un relevé (dates, sens des montants, CSV) et analyse : revenus, charges, habitudes
  ui/
    nav.js               navigation partagée (évite les imports circulaires)
    shell.js             barre d'onglets, pile de vues, rafraîchissement
    onboarding.js        accueil, choix des pots (2 touches), protection (mot de passe + clé de secours), verrou, récupération
    jars.js              éditeur des pourcentages, choix de la monnaie
    editors.js           éditeurs de listes (comptes, charges, dépenses annuelles, objectifs), revenu
    forms.js             formSheet() : formulaires en feuille, décrits par des champs
    common.js            en-têtes, lignes de transaction, choix de catégorie, édition
    today.js             Aujourd'hui : pot Plaisir, tuiles des autres pots, question proactive, « Rends-moi plus précis », saisie, cartes, la paie qui coule dans les pots
    history.js           Historique : répartition, recherche, filtres
    pots.js              Pots : solde de chaque pot, objectifs et réserves, virements entre pots
    importer.js          import d'un relevé : lecture, propositions à cocher, application
    settings.js          Réglages
```

## Architecture
- **Couches** : `lib` (outils sans état) → `data` (modèle, coffre) → `logic` (calculs purs, testables sous Node) → `ui`. `logic/` n'importe jamais `ui/` ni `vault.js`. Exception assumée : `ledger.js` importe des fonctions pures de `budget.js` (répartition, charges dues).
- **Les chiffres viennent du code, jamais d'une IA.** `budget.js` calcule tout ; `advisor.js` ne fait que lire ces chiffres et formuler.
- **État** : un seul objet (`defaultState()` dans `model.js`). Toujours le modifier via `vault.update(s => …)`, qui notifie puis enregistre. Les enregistrements passent par une file (`saveChain`) pour garder l'ordre. Les transactions passent par `ledger.js` pour garder les soldes justes.
- **Rafraîchissement** : `vault.onChange` → le shell appelle `refresh()` de la vue courante (Aujourd'hui) ou la reconstruit. `listEditor()` se rafraîchit seul et se désabonne quand il quitte le DOM.
- **Navigation** : `nav.go(tab)`, `nav.push(factory)`, `nav.back()`, `nav.restart()` (relance le routage de `main.js`).

### Coffre et confidentialité
- Une clé de données AES-GCM 256 chiffre tout l'état.
- **Au départ, pas de mot de passe** (`createLocal`) : la clé est générée **non exportable** et gardée dans IndexedDB (`deviceKey`) ; le fichier a `keys: {}`. Si les données du navigateur sont effacées, ce budget est perdu (`isLost()` → écran dédié).
- **Protéger** (`protect(password, remember)`) : nouvelle clé de données, enveloppée par une clé tirée du mot de passe (PBKDF2-SHA256, 600 000 itérations) et par une clé tirée de la **clé de secours** (160 bits, base32 de Crockford, 8 groupes de 4). Obligatoire avant Drive, une sauvegarde ou un import de relevé (`requireProtection(reason, then)` dans `onboarding.js`) ; `lock`, `backupText`, `enableDrive` refusent sinon.
- Fichier du coffre : `{ format: 'mon-budget-coffre', version, updatedAt, keys: { password, recovery }, data: { iv, ct } }`. Seul `updatedAt` est en clair (pour la synchro).
- « Rester déverrouillé » garde dans IndexedDB une copie **non exportable** de la clé (`deviceKey`). « Verrouiller » la supprime.
- Drive : fichier `Nkap (coffre chiffré).json` (l'ancien nom `Mon Budget (coffre chiffré).json` est toujours retrouvé), scope `drive.file`. La version la plus récente (`updatedAt`) l'emporte. Avant d'écraser un fichier distant, on vérifie qu'on sait le déchiffrer (sinon c'est un autre coffre). Le jeton Google vit en mémoire et dans sessionStorage (environ 1 h), puis « Reconnecter Drive ».
- Jamais d'IBAN ni de numéro de compte : un compte, c'est un nom, un type et un solde.
- **Relevé bancaire** : lu en mémoire sur l'appareil, jamais envoyé ni conservé. `statement.js` retire les numéros des descriptions et masque les noms de personnes des virements Interac. Seuls restent les charges choisies, le revenu régulier et `profile` (totaux par catégorie).
- **Avis de Claude** (désactivé par défaut) : `claudePrompt()` produit un texte de chiffres sans noms de comptes, descriptions ni historique. L'utilisateur le voit, le modifie, puis le copie dans claude.ai avec son propre abonnement. Aucun appel d'API.

### Modèle de données (version 2)
```js
settings:      { payday: 1–31, claudeAdvice: bool, currency: 'CAD'|'EUR'|…, jars: { necessites: 55, … } }  // % qui font 100
startDate:     'AAAA-MM-JJ'          // création du budget
income:        { fixed }             // revenu régulier mensuel (facultatif : estimation et rappel de paie)
accounts:      [{ id, name, kind: courant|epargne|joint|autre, balance, balanceDate }]
charges:       [{ id, name, amount, day, category, accountId, since }]   // mensuelles, pot = celui de la catégorie
annual:        [{ id, name, amount, month, jar }]                       // réserve de 1/12 par mois écoulé
goals:         [{ id, name, target, saved, deadline, jar }]             // saved = mis de côté hors de l'appli
transactions:  [{ id, type: expense|income|transfer, amount, category, description, date, accountId,
                  jar (dépense), split { pot: montant } + splitMode 'pots'|idPot (revenu), from/to (virement),
                  planned (id de charge), provision (id de réserve), noBalance, createdAt }]
postedCharges: { 'idCharge:AAAA-MM': true }                             // charges déjà comptées
skipped:       [{ id, amount, category, jar, date, moved }]             // renoncements
learned:       { motClé: catégorie }                                    // premier mot de la description
profile:       null | { importedAt, months, incomeMonthly, monthly: { catégorie: montant } }   // dernier relevé
dismissed:     { clé: date }                                            // questions et cartes écartées (la clé contient le jour, la période ou l'étape)
```
- Pots (`JARS`) : `necessites`, `securite`, `liberte`, `education`, `plaisir`, `dons`. Modèles (`JAR_PRESETS`) : classique 55/10/10/10/10/5, matelas 40/30/5/5/15/5, 50/30/20.
- Catégories et leur pot : `courses`, `transport`, `logement` (Logement & factures), `sante`, `autres` → Nécessités ; `sorties` (Restos & livraisons), `loisirs`, `shopping`, `cadeaux`, `abonnements` → Plaisir ; `education` → Éducation ; `dons` → Dons. Plus `revenus` pour les entrées.
- Monnaies (`CURRENCIES`) : CAD, EUR, USD, CHF, GBP, XOF, XAF, MAD, TND, HTG. `detectCurrency()` devine d'après le fuseau puis la langue. `setCurrency()` est appelé à chaque changement d'état.

### Règles de calcul (`budget.js`)
- **Période** : du jour de paie à la veille de la paie suivante (jour borné à la longueur du mois).
- **Répartition** : un revenu est coupé selon les % (`splitIncome`, l'arrondi va au plus gros pot), ou mis entier sur un pot (« Reçu 300 $ pour mon matelas »). La répartition est figée dans la transaction : changer les % ne touche que les revenus suivants.
- **Solde d'un pot** = somme de ses entrées − ses dépenses ± virements. Une dépense va au pot de sa catégorie (ou à `jar` si précisé).
- **Disponible** = solde − charges encore à venir dans la période − réserves annuelles (bornées au solde). C'est ce chiffre que montre l'écran et que juge le copilote.
- **Charges** : comptées toutes seules le jour venu (`postDueCharges`, au démarrage et au retour sur l'appli), à partir de `since`, une fois par mois.
- **Réserves annuelles** : 1/12 par mois **écoulé** d'un cycle de 12 mois qui finit au mois de la dépense. Une dépense n'est prise sur une réserve que si elle suffit.
- **Objectifs** : le solde d'un pot est partagé entre ses objectifs au prorata de leur cible, plus `saved`. Date estimée au rythme mensuel du pot.
- **Revenu estimé** = le plus grand entre `income.fixed` et la moyenne des revenus des 90 derniers jours.
- **Recalage** : écart entre solde attendu et solde réel = dépenses non notées (proposées sur le pot Plaisir) ou revenu non noté.

### Relevé bancaire (`pdf.js`, `statement.js`)
- `pdfLines(buffer)` : texte des pages regroupé en lignes et segments (positions x). Refuse les PDF chiffrés et les scans (pas de texte).
- `readStatement(lines)` : dates FR et EN (avec ou sans année), sens des montants par l'évolution du solde, puis la colonne (Retraits / Dépôts), le signe, les mots-clés. Cartes de crédit reconnues ; virements entre comptes et paiements de carte écartés.
- `analyze(ops)` : revenus par source (réguliers ou non), charges récurrentes (même commerçant, montant stable, chaque mois), dépenses mensuelles par catégorie, part des nécessités comparée au pot.

### Proactivité (`nudges.js`)
- `nextQuestion(state, snapshot, now)` renvoie **une seule** question (ou rien), par priorité : paie arrivée ? (jusqu'à 7 jours après le jour de paie) ; étape d'objectif (25, 50, 75, 100 %, seulement si l'argent vient de l'appli) ; le soir après 18 h, rien noté aujourd'hui ; vendredi et samedi, le Plaisir du week-end ; solde du compte principal vieux de 14 jours.
- Budget vide : seule la question de la paie. Une question écartée ne revient pas (`dismissed[key]`).
- **Dans l'appli seulement**, à l'ouverture. Pas de rappel appli fermée ni de calendrier (choix de l'utilisateur) ; de vraies notifications viendront plus tard, avec des messages génériques, jamais de montants.

### Copilote (`advisor.js`)
- Juge sur le **disponible du pot** de la dépense. Une charge connue est « déjà prévue » ; une réserve annuelle est utilisée d'abord ; pots vides → `unknown` (« Note un revenu »).
- Verdict `ok` / `warn` / `no` / `unknown`. `no` : pot vide, achat qui le ferait passer en négatif, ou plus de 50 % du disponible. `warn` : plus de 20 %, rythme journalier qui tomberait sous 60 % du normal (pots du quotidien), ou 3e fois de la semaine en restos, shopping ou loisirs.
- Le ton est celui d'un **ami exigeant**, au tutoiement : verdict d'abord (« Vas-y. », « Je te le déconseille. », « Pas cette fois. »), raisons chiffrées ensuite (dont le poids face à l'épargne du mois), alternative concrète pour finir.
- Interface remplaçable : `advise(state, snapshot, request) → { verdict, title, lines, suggestion, jar }`.

## Conventions
- Code et identifiants en anglais ; commentaires en français ; **tutoiement** partout en français.
- **Deux langues.** Chaque texte affiché s'écrit dans les deux, à l'endroit où il sert : `L('Vas-y.', 'Go for it.')` (`lib/i18n.js`). Jamais un texte en dur dans une seule langue. Les libellés des pots, catégories, monnaies, types de compte et modèles sont des getters (`bilingual()` dans `model.js`) : ne pas les figer dans une constante calculée au chargement. Les listes de messages (réflexion, lecture d'un relevé) sont des fonctions.
- La langue est devinée d'après l'appareil (`detectLang()` : français si l'appareil est en français, anglais sinon), puis gardée dans `localStorage` (`nkap.lang`) : elle sert avant l'ouverture du coffre. On la change dans Réglages (`nav.restart()` redessine tout) ou par le lien discret sous l'accueil.
- La saisie libre comprend **les deux langues**, quelle que soit la langue choisie (`parser.js`). Les données de l'utilisateur (noms de comptes, charges, objectifs) restent telles qu'il les a écrites.
- En anglais, les pots s'appellent Necessities (« Needs » en court), Security, Financial freedom (« Freedom »), Education, Fun, Giving ; le copilote dit « Go for it. », « I'd skip it. », « Not this time. ».
- Formatage uniquement via `lib/format.js` : `money()` n'affiche les centimes que s'il y en a (« 1 234,56 $ » ou « $1,234.56 » selon la langue). `plural()` suit la règle de la langue (« 0 jour », « 0 days »). Dates métier en ISO locale (`parseISO`, jamais `new Date('AAAA-MM-JJ')`).
- Texte utilisateur toujours via `textContent` (le `h()` de `dom.js` s'en charge). `innerHTML` est réservé aux icônes statiques.
- Ne pas passer `undefined`, `false` ou `''` au `replaceChildren()` natif : il les écrit en texte. Passer par `h()` ou filtrer avant.
- **Moment signature** : un revenu « coule » dans les pots (barre et tuiles, pot après pot, 150 ms d'écart). `renderHero`/`renderTiles` ne redessinent que si les chiffres changent, sinon l'animation serait coupée.
- Style Apple : police système, listes groupées, feuilles qui montent du bas, gros chiffres en `tabular-nums`. Clair et sombre via `prefers-color-scheme`, animations coupées avec `prefers-reduced-motion`. Signes de vie discrets : chiffre qui défile, texte qui scintille pendant la réflexion, exemples qui défilent dans la zone de saisie, halo dégradé quand on écrit.
- Mobile d'abord : colonne de 600 px maximum, zones sûres (`env(safe-area-inset-*)`), champs de 16 px minimum (pas de zoom iOS).
- Après l'ajout d'un fichier JS, l'ajouter à `ASSETS` dans `sw.js`, et changer `CACHE` (et `APP_VERSION`) à chaque mise en ligne. Le service worker recharge avec `cache: 'no-cache'` pour ne jamais servir un vieux module.
- `h()` accepte des variables CSS dans `style` (`{ '--jar': couleur }`).
- Parcours d'entrée : **3 touches au plus** avant d'utiliser l'appli. Tout le reste se propose ensuite (« Rends-moi plus précis »), sans bloquer.

## Publier
- Dépôt GitHub : `adn2035/nkap`, démo sur GitHub Pages (`https://adn2035.github.io/nkap/`, branche `main`, racine). Tous les chemins sont relatifs : l'appli marche aussi dans un sous-dossier.
- `archive/` et `.claude/` ne sont pas versionnés (`.gitignore`). Jamais de vrai relevé ni de sauvegarde (`*.coffre.json`) dans le dépôt.
- Les captures du README se refont dans le panneau d'aperçu (390 × 844), à l'adresse de test `127.0.0.1:8790`, avec un budget de démonstration effacé ensuite.

## Tester
- `npm test` lance toute la suite (Node 22 ou plus).
- La logique se teste sous Node : importer `js/logic/*.js`, `js/lib/pdf.js` et `js/lib/crypto.js` (WebCrypto et DecompressionStream sont disponibles dans Node). Node a un `navigator` en anglais : appeler d'abord `setLang('fr', { remember: false })` pour tester en français.
- Relevé de test : écrire un relevé en texte, puis `cupsfilter -o landscape releve.txt > releve.pdf` (outil intégré à macOS) donne un vrai PDF à lire avec `pdfLines`.
- Dans le navigateur : « Commencer », « C'est parti » ; essayer la zone de saisie (« Reçu 1 500 $ de paie », « 28 $ DoorDash », « Je peux m'offrir un resto à 60 $ ? », « Reçu 300 $ pour mon matelas », « J'ai 1 243 $ sur le compte chèques » ; en anglais : « Got paid $1,500 », « $28 DoorDash », « Can I afford a $60 restaurant? », « I have $1,243 in chequing ») ; importer un relevé (demande d'abord la protection) ; changer de monnaie et de langue ; verrouiller, se tromper de mot de passe, déverrouiller, récupérer avec la clé de secours ; exporter une sauvegarde et la réimporter. Effacer l'appareil à la fin (Réglages).
