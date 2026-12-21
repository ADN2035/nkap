# Nkap — Vision

> Savoir, avant de dépenser.

*Nkap* veut dire « argent » au Cameroun. La voix, les mots et le visuel sont dans [editorial.md](editorial.md).

## Le problème
- L'argent file sans qu'on sache où, surtout en restos et livraisons commandés « à l'aveugle ».
- Les dépenses « imprévues » sont en fait prévisibles (Noël, vacances, rentrée, abonnements oubliés), mais on ne les anticipe pas.
- Les méthodes classiques sont des règles générales (« tant de % pour tel poste ») et demandent de la discipline (une heure par semaine, des imports bancaires) : on abandonne.
- Trop de questions avant de commencer : on se fatigue avant même d'utiliser l'outil.

## La philosophie : chaque dollar a un pot
Chaque revenu est réparti **dès qu'il arrive**, selon des pourcentages que l'utilisateur choisit une fois (méthode des 6 pots) :

| Pot | Par défaut | Pour quoi |
|---|---|---|
| Nécessités | 55 % | Loyer, courses, transport, factures |
| Sécurité | 10 % | Fonds d'urgence (le matelas), épargne à long terme |
| Liberté financière | 10 % | Son entreprise, ses investissements, ses projets |
| Éducation | 10 % | Livres, formations, cours |
| Plaisir | 10 % | Restos, sorties, envies : à dépenser sans culpabilité |
| Dons | 5 % | Associations, entraide |

D'autres modèles sont proposés (« Construire mon matelas » : 40/30/5/5/15/5 ; 50/30/20), et chaque pourcentage s'ajuste.

## La réponse
Un outil de suivi qui demande **zéro discipline**, avec un **copilote exigeant** qu'on consulte au moment de décider.

1. **Deux touches pour commencer** : « Commencer », puis « C'est parti » sur les pourcentages proposés (et la monnaie, devinée). On entre dans l'appli avec des zéros. Pas de mot de passe, pas de formulaire.
2. **Une seule zone de saisie**, au clavier ou à la voix :
   - « Reçu 1 500 $ de paie » répartit le revenu dans les pots (ou sur un seul : « Reçu 300 $ pour mon matelas »).
   - « 28 $ DoorDash » enregistre la dépense dans le bon pot (catégorie devinée).
   - « Je peux m'offrir un resto à 40 $ ? » demande l'avis du copilote, qui juge sur ce qui reste dans le pot. **Poser la question, c'est déjà enregistrer.**
   - « J'ai 1 243 $ sur le compte chèques » recale le solde et montre l'écart (dépenses non notées).
3. **L'outil apprend de toi, quand tu veux** : « Rends-moi plus précis » propose, sans jamais l'imposer, d'importer un relevé bancaire, d'ajouter ses charges, de fixer un objectif, de protéger son budget.
4. **Import d'un relevé** (PDF ou CSV), lu sur l'appareil : revenus réguliers, charges et abonnements récurrents, habitudes par catégorie, et un avis sur le réglage des pots (« Tes nécessités pèsent 40 % de tes revenus, ton pot en prévoit 55 % »).
5. **L'outil vient vers toi**, dans l'appli : charges comptées toutes seules le jour venu, et à l'ouverture **une seule question utile** (ta paie est arrivée ? une dépense aujourd'hui ? ton Plaisir pour le week-end, une étape d'objectif, ton solde réel). Pas de revue hebdomadaire, pas de calendrier.

## Principes
- **Simple et direct.** Un écran principal, un chiffre (le pot Plaisir), une zone de saisie. Trois touches au plus avant d'utiliser l'appli.
- **Exigeant mais juste.** Le copilote dit non quand c'est non, explique pourquoi avec des chiffres et propose une alternative.
- **Confidentialité d'abord.**
  - Données chiffrées sur l'appareil (AES-256) dès la première seconde, avec une clé propre à l'appareil.
  - Mot de passe et clé de secours proposés plus tard, et obligatoires avant Google Drive, une sauvegarde ou un import de relevé.
  - Stockage dans le Google Drive de l'utilisateur (fichier chiffré), ou sur l'appareil uniquement.
  - Un relevé est lu sur l'appareil, jamais envoyé, jamais conservé : on ne garde que des totaux par catégorie. Jamais de numéro de compte ni de nom de personne.
  - Conseils calculés par des règles locales. Aucune IA par défaut.
  - Avis de Claude en option, désactivé au départ : l'outil prépare un résumé chiffré sans données personnelles, l'utilisateur le voit, le modifie et le colle lui-même dans Claude, **avec son propre abonnement** (aucun coût d'API).
- **Les chiffres viennent du code, jamais de l'IA.** L'IA ne fait que juger et formuler.
- **Plusieurs monnaies** : dollar canadien par défaut au Canada, choix dans les réglages.

## Versions
- **V1** : chiffrement et clé de secours, Google Drive, saisie unique (texte et dictée), copilote par règles, recalage du solde, historique, objectifs, renoncements, avis de Claude via copier-coller.
- **V1.1** : les 6 pots (répartition des revenus, virements entre pots, objectifs rattachés à un pot), entrée en deux touches, protection plus tard, charges comptées le jour venu, rappel de paie, import de relevé PDF/CSV, choix de la monnaie.
- **V1.2** : nom Nkap et icône des six pots, ligne éditoriale, la paie qui coule dans les pots, questions proactives à l'ouverture.
- **V1.3** : version anglaise (interface, copilote, questions, relevé), choisie d'après l'appareil et réglable ; la saisie libre comprend le français et l'anglais.
- **Ensuite** : vraies notifications (messages génériques, sans montants), projets de couple partagés (fichier Drive commun, suivi à un ou à deux), messages proactifs plus riches, comparaison des mois à partir des imports.
