<div align="center">

<img src="icons/icon-192.png" width="96" height="96" alt="Icône de Nkap : six pots, remplis à des niveaux différents">

# Nkap

**Savoir, avant de dépenser.**

Une appli de budget privée, pour ton téléphone. Chaque revenu est réparti dans six pots, tout est chiffré sur ton appareil, et un copilote exigeant te dit, chiffres à l'appui, si tu peux t'offrir quelque chose *avant* de l'acheter.

[**L'essayer en ligne**](https://adn2035.github.io/nkap/) · [L'installer sur ton téléphone](#linstaller-sur-ton-téléphone) · [Comment ça marche](#comment-ça-marche) · [English](README.md)

[![Tests](https://github.com/adn2035/nkap/actions/workflows/tests.yml/badge.svg)](https://github.com/adn2035/nkap/actions/workflows/tests.yml)
![Aucune dépendance](https://img.shields.io/badge/d%C3%A9pendances-0-brightgreen)
![Sans compilation](https://img.shields.io/badge/build-aucun-brightgreen)
[![Licence : MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)

</div>

<p align="center">
  <img src="docs/screenshots/today-fr-dark.jpg" width="23%" alt="L'écran Aujourd'hui en français, en mode sombre">
  <img src="docs/screenshots/payday-pouring-en.jpg" width="23%" alt="Une paie de 3 000 $ qui coule dans les six pots, l'un après l'autre">
  <img src="docs/screenshots/copilot-en.jpg" width="23%" alt="Le copilote qui déconseille un resto à 90 $, avec les chiffres derrière son avis">
  <img src="docs/screenshots/jars-en.jpg" width="23%" alt="L'écran des pots : ce qui reste dans chacun">
</p>

---

## Pourquoi Nkap

*Nkap* veut dire « argent » au Cameroun.

La plupart des outils de budget échouent pour les mêmes raisons : ils demandent de la discipline (une revue chaque semaine, des imports chaque mois), trop de questions avant de commencer, et ils montrent ce qu'on a dépensé *après* coup. La vraie décision se prend avant, dans les deux secondes où l'on commande à manger ou achète une veste.

Nkap est construit autour de ce moment :

- **Deux touches pour commencer.** Tu choisis ta répartition (ou tu gardes celle proposée), et tu es dedans. Pas de compte, pas de formulaire, pas de mot de passe.
- **Une seule zone de saisie**, au clavier ou à la voix : `28 $ DoorDash`, `Reçu 1 500 $ de paie`, `Je peux m'offrir un resto à 60 $ ?`, `J'ai 1 243 $ sur le compte chèques`. Elle comprend le français et l'anglais.
- **Un copilote qui sait dire non.** Il juge chaque achat sur ce qui reste vraiment dans le bon pot, une fois déduites les charges encore à venir ce mois-ci. Le verdict d'abord, puis les chiffres, puis une alternative concrète.
- **Rien ne quitte ton appareil.** Pas de serveur, pas de compte, pas d'abonnement, pas de pistage. Ton budget est chiffré en AES-256 avant même d'être écrit.

### Une preuve de concept d'IA responsable

Nkap est une preuve de concept d'**[Alain Didier Noutchegueme](https://adn2035.github.io/Alain-Didier-Noutchegueme/)**, consultant en stratégie IA. Elle explore une question que je pose souvent à mes clients : *où ne faut-il pas utiliser l'IA ?*

- **Les chiffres viennent du code, jamais d'un modèle.** Chaque solde, chaque montant par jour, chaque verdict est calculé par des règles déterministes et testées (`js/logic/`). Un modèle de langage peut se tromper en arithmétique ; un budget, non.
- **La confidentialité par l'architecture, pas par la promesse.** Les relevés bancaires sont lus sur l'appareil par un lecteur de PDF écrit à la main. Rien n'est envoyé. Seuls des totaux par catégorie sont gardés ; les numéros de compte et les noms de personnes sont retirés.
- **L'IA comme second avis, si tu le veux.** Une fois l'option activée, Nkap prépare un court résumé fait uniquement de chiffres (ni nom de compte, ni description, ni historique). Tu le lis, tu le modifies, et tu le colles toi-même dans Claude, avec ton propre abonnement. Pas de clé d'API, pas de coût en plus, rien n'est envoyé sans toi.

## Fonctionnalités

| | |
|---|---|
| **Six pots** | Chaque revenu est réparti tout de suite : Nécessités 55 %, Sécurité 10 %, Liberté financière 10 %, Éducation 10 %, Plaisir 10 %, Dons 5 % (méthode de T. Harv Eker). Des modèles (« Construire mon matelas », 50/30/20) et un réglage fin. Un revenu peut aussi aller entier dans un pot : `Reçu 300 $ pour mon matelas`. |
| **Le copilote** | Des verdicts fondés sur des règles, qui jugent le *disponible* du pot (solde − charges encore dues − réserves annuelles) : `Vas-y.` / `Je te le déconseille.` / `Pas cette fois.`, avec ce qu'il resterait par jour, le poids face à ton épargne du mois, le 3e resto de la semaine, et une alternative. |
| **La paie qui coule** | Le moment signature : la paie remplit les pots, l'un après l'autre. |
| **Charges fixes** | Loyer, forfait, abonnements : comptés tout seuls le jour venu, sur le bon pot. |
| **Dépenses annuelles** | Noël, vacances, impôts : un douzième est mis de côté chaque mois, pour que rien ne soit « imprévu ». |
| **Objectifs** | Matelas de sécurité, entreprise, apport immobilier. Progression, date estimée à ton rythme, étapes à 25, 50, 75 et 100 %. |
| **Une question à la fois** | À l'ouverture, au plus une question utile : ta paie est arrivée ? une dépense aujourd'hui ? ton Plaisir pour le week-end ? ton solde réel ? |
| **Recalage du solde** | Tu donnes ton solde réel en une phrase ; Nkap montre l'écart et le transforme en dépenses oubliées (ou en revenu) en une touche. |
| **Import de relevé** | PDF ou CSV, lu sur l'appareil : revenus réguliers, charges et abonnements récurrents, habitudes par catégorie, et un avis sur ta répartition. |
| **Deux langues** | Français et anglais, choisis d'après l'appareil et modifiables à tout moment. Les montants et les dates suivent la langue (`1 234,56 $` / `$1,234.56`). |
| **Dix monnaies** | CAD, EUR, USD, CHF, GBP, XOF, XAF, MAD, TND, HTG, devinées d'après le fuseau horaire. |
| **Hors connexion** | S'installe sur l'écran d'accueil (PWA), en clair et en sombre. |
| **Synchronisation, si tu veux** | Ton coffre chiffré dans *ton propre* Google Drive (voir [la configuration](#facultatif--synchroniser-avec-google-drive)), ou une sauvegarde chiffrée. |

## L'installer sur ton téléphone

Nkap est une appli web qui s'installe depuis le navigateur : rien à chercher dans l'App Store ou le Play Store, et rien à payer. Ouvre **https://adn2035.github.io/nkap/** (ou [ta propre copie](#héberger-ta-propre-copie)), puis :

| Appareil | Étapes |
|---|---|
| **iPhone / iPad** | Ouvre le lien dans **Safari** → touche **Partager** (le carré avec une flèche) → **Sur l'écran d'accueil** → **Ajouter**. |
| **Android** | Ouvre le lien dans **Chrome** → touche **⋮** → **Installer l'application** (ou **Ajouter à l'écran d'accueil**) → **Installer**. |
| **Mac** | **Safari** (macOS 14 et plus) : **Fichier → Ajouter au Dock**. **Chrome / Edge** : clique sur l'icône d'installation à droite de la barre d'adresse. |
| **Windows / Linux** | **Chrome / Edge** : clique sur l'icône d'installation à droite de la barre d'adresse, ou **⋮ → Installer Nkap**. |

Nkap s'ouvre ensuite en plein écran, comme une appli native, et marche hors connexion.

**Bon à savoir**

- Ton budget vit **dans ce navigateur, sur cet appareil**. Avant d'effacer les données du navigateur ou de changer de téléphone, va dans **Réglages → Protéger mon budget** (mot de passe et clé de secours), puis **Exporter une sauvegarde chiffrée**, ou active Google Drive.
- Pour avoir le même budget sur ton téléphone et ton ordinateur : protège-le, puis utilise Google Drive, ou exporte une sauvegarde sur un appareil et choisis **J'ai déjà un budget → Ouvrir une sauvegarde** sur l'autre.
- **La dictée** utilise celle du navigateur : elle marche dans Chrome et Safari sur les téléphones récents, une fois le micro autorisé.

## Héberger ta propre copie

Nkap, ce sont des fichiers statiques (HTML, CSS, JavaScript). N'importe quel hébergeur statique convient ; GitHub Pages est gratuit et prend deux minutes :

1. **Forke** ce dépôt.
2. Dans ta copie : **Settings → Pages → Build and deployment → Source : Deploy from a branch**, branche `main`, dossier `/ (root)` → **Save**.
3. Une minute plus tard, ta copie est en ligne à `https://<ton-identifiant>.github.io/nkap/`. Installe-la sur ton téléphone comme ci-dessus.

Nkap doit être servi en **HTTPS** (ou depuis `localhost`) : WebCrypto et le service worker sont désactivés en HTTP simple et en `file://`.

## Le lancer sur ton ordinateur

Rien à installer, rien à compiler. Il faut Python 3 (déjà présent sur macOS et la plupart des Linux) ou Node.js.

```bash
git clone https://github.com/adn2035/nkap.git
```

```bash
cd nkap
```

```bash
python3 -m http.server 8790
```

Puis ouvre http://localhost:8790. (Avec Node : `npx serve -l 8790`.)

> Un téléphone sur le même Wi-Fi ne peut pas utiliser `http://<adresse-de-ton-ordinateur>:8790` : les navigateurs n'autorisent le chiffrement qu'en HTTPS ou sur `localhost`. Pour essayer sur un téléphone, passe par ta copie GitHub Pages.

### Lancer les tests

La logique (pots, copilote, saisie, relevés, chiffrement, langues) est du JavaScript pur, qui tourne sous Node.js 22 ou plus, sans aucune dépendance :

```bash
npm test
```

Les tests utilisent un relevé bancaire inventé, dans `tests/fixtures/` (en PDF, en texte et en CSV). Ils tournent aussi à chaque envoi sur GitHub, avec GitHub Actions.

### Facultatif : synchroniser avec Google Drive

La synchronisation est désactivée tant que tu n'as pas ajouté ton propre identifiant client OAuth Google (gratuit, et ce n'est pas un secret) :

1. Dans la [console Google Cloud](https://console.cloud.google.com/), crée un projet et active la **Google Drive API**.
2. Configure l'**écran de consentement OAuth** (Externe), avec le seul scope `https://www.googleapis.com/auth/drive.file` : Nkap ne voit que le fichier qu'il crée.
3. Crée un **ID client OAuth** de type *Application Web*, avec ton site comme origine JavaScript autorisée (`http://localhost:8790` pour les tests, `https://<ton-identifiant>.github.io` pour ta copie).
4. Colle-le dans `js/config.js` : `export const GOOGLE_CLIENT_ID = '…apps.googleusercontent.com';`

Le coffre enregistré dans Drive est chiffré : Google ne peut pas le lire. Le guide complet est dans [docs/google-drive.md](docs/google-drive.md).

## Comment ça marche

```
index.html ── js/main.js
                 │
   ui/      écrans : Aujourd'hui, Historique, Pots, Réglages, accueil, import de relevé
   logic/   fonctions pures, testées sous Node : budget, copilote, saisie, questions, relevé
   data/    modèle, opérations, coffre chiffré, Google Drive
   lib/     outils DOM, formats, langues, IndexedDB, WebCrypto, lecture de PDF
```

- **Pas de framework, pas de dépendance, pas de compilation.** Des modules ES natifs : environ 5 600 lignes de JavaScript et 2 200 de CSS. Chaque couche ne dépend que de celles du dessous ; `logic/` ne touche jamais à l'écran ni au coffre, et c'est ce qui la rend testable.
- **Un seul objet d'état**, modifié uniquement par `vault.update(fn)`, qui redessine l'écran courant et enregistre une copie chiffrée (les écritures passent par une file pour garder leur ordre).
- **Le calcul des pots** (`js/logic/budget.js`) : une période va du jour de paie à la veille de la suivante. *Disponible* = solde du pot − charges fixes encore dues dans la période − réserves annuelles. La répartition est figée dans chaque revenu : changer ses pourcentages ne réécrit jamais le passé.
- **Le copilote** (`js/logic/advisor.js`) : `no` si le pot est vide, passerait en négatif, ou si l'achat prend plus de 50 % du disponible ; `warn` au-delà de 20 %, si le montant par jour tombait sous 60 % de la normale, ou au 3e resto, achat ou loisir de la semaine. Son interface, `advise(state, snapshot, request) → { verdict, title, lines, suggestion }`, peut accueillir un autre conseiller plus tard.
- **La saisie** (`js/logic/parser.js`) : les montants sous toutes leurs formes (`1 234,56`, `1,234.56`, `$28`, `28 $`), l'intention (dépense, revenu, question, solde), la catégorie d'après environ 440 mots-clés français et anglais, et elle apprend de tes corrections.
- **La lecture des relevés** (`js/lib/pdf.js`, `js/logic/statement.js`) : un petit lecteur de texte PDF écrit de zéro (flux Flate, flux d'objets, polices ToUnicode, positionnement du texte) regroupe le texte en lignes et en colonnes. Dates en français et en anglais ; débit ou crédit trouvé par l'évolution du solde, puis la colonne, le signe ou des mots-clés. Une charge récurrente = même commerçant, montant stable, chaque mois.
- **Les langues** (`js/lib/i18n.js`) : chaque texte affiché est écrit dans les deux langues à l'endroit où il sert, `L('Vas-y.', 'Go for it.')`, pour qu'une traduction manquante saute aux yeux.

### Confidentialité et sécurité

| | |
|---|---|
| **Chiffrement** | Une clé AES-GCM de 256 bits chiffre tout l'état. Seule la date de dernière modification est en clair. |
| **Sans mot de passe** (au départ) | La clé est générée *non exportable* et gardée dans IndexedDB : ses octets ne peuvent pas être lus, même par la page. Effacer les données du navigateur fait perdre le budget, et l'appli le dit. |
| **Avec un mot de passe** | La clé est enveloppée deux fois : par une clé tirée de ton mot de passe (PBKDF2-SHA256, 600 000 itérations), et par une clé de secours de 160 bits (8 groupes de 4 caractères en base32 de Crockford) que tu gardes. Obligatoire avant Google Drive, une sauvegarde ou un import de relevé. |
| **Relevés bancaires** | Lus en mémoire, jamais envoyés, jamais conservés. Les numéros de carte et de compte sont retirés des descriptions ; les noms dans les virements Interac sont masqués. Seuls des totaux mensuels par catégorie sont gardés. |
| **Comptes** | Jamais d'IBAN ni de numéro de compte : un compte, c'est un nom, un type et un solde. |
| **Réseau** | Une politique de sécurité du contenu (CSP) stricte n'autorise que la connexion Google et Drive, et seulement si tu configures Drive. |
| **IA** | Désactivée au départ. Une fois activée, tu vois, modifies et envoies toi-même le résumé. |

## Organisation du projet

```
index.html              page unique, CSP stricte
manifest.webmanifest    installation sur l'écran d'accueil
sw.js                   hors connexion (réseau d'abord, cache en secours)
css/app.css             tout le style : clair et sombre, zones sûres, animations réduites
icons/                  icône de l'appli (SVG + PNG 180/192/512)
js/                     l'appli (voir « Comment ça marche »)
tests/                  tests Node et relevé bancaire inventé
docs/                   vision, ligne éditoriale, guide Google Drive, captures d'écran
CLAUDE.md               notes d'architecture pour le développement assisté par IA
```

## Principes de conception

- **Une question par écran.** Aujourd'hui : *combien je peux dépenser ?* Pots : *où en est mon argent ?* Historique : *où est-il passé ?* Le copilote : *est-ce que je devrais ?*
- **Trois touches au plus** avant d'utiliser l'appli. Tout le reste se propose ensuite, sans jamais s'imposer.
- **Le chiffre avant la phrase.** Des mots de tous les jours, des phrases courtes, ni culpabilité ni flatterie, pas de point d'exclamation.
- **Des signes de vie discrets.** Des chiffres qui défilent, un texte qui scintille pendant que le copilote réfléchit, des exemples qui passent dans la zone de saisie, et un moment fort : la paie qui coule dans les pots.

La ligne éditoriale complète (voix, mots, proactivité, visuel, en français et en anglais) est dans [docs/editorial.md](docs/editorial.md), et la vision produit dans [docs/vision.md](docs/vision.md).

## La suite

- De vraies notifications, avec des messages génériques seulement (jamais de montants).
- Des projets de couple partagés : un fichier chiffré commun, suivi à un ou à deux.
- La comparaison des mois à partir des relevés importés.
- D'autres présentations de relevés bancaires.

## L'auteur

Conçu et réalisé par **[Alain Didier Noutchegueme](https://adn2035.github.io/Alain-Didier-Noutchegueme/)**, consultant en stratégie IA, comme preuve de concept. Développé avec une IA en binôme (Claude Code) : [CLAUDE.md](CLAUDE.md) est le cahier des charges à partir duquel l'agent de code travaille.

## Licence

[MIT](LICENSE) © 2026 Alain Didier Noutchegueme
