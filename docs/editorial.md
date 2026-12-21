# Nkap — Ligne éditoriale

> **Nkap** — Savoir, avant de dépenser.

*Nkap* veut dire « argent » au Cameroun. Le mot ressemble à *cap* : savoir où va son argent, et garder le cap vers ses objectifs.

## Pour qui
Quelqu'un de **rigoureux**, qui a des **objectifs précis** (un matelas de sécurité, une entreprise, un projet immobilier, un projet de couple) et qui veut les atteindre. Il n'a pas besoin d'être convaincu de suivre son budget. Il veut un outil **précis, rapide et franc**, qui ne lui fait pas perdre de temps.

## Le principe : une question par écran
On retire tout ce qui ne répond pas à la question de l'écran.

| Écran | La question |
|---|---|
| Aujourd'hui | Combien je peux dépenser ? |
| Pots | Où en est mon argent ? |
| Historique | Où est-il parti ? |
| Copilote | Est-ce que je peux ? |

**3 touches au plus** avant d'utiliser l'appli. Tout le reste se propose ensuite, sans bloquer.

## Les mots
- **Le chiffre avant la phrase.** « 105 $ en Plaisir », pas « Ton budget plaisir disponible s'élève à… ».
- **Des mots de tous les jours** : pot, paie, charge, matelas, objectif. Jamais : enveloppe, allocation, solde prévisionnel, transaction.
- **Des verbes, au tutoiement** : « Note ta paie », « Mets-les en Sécurité », « Répartis ».
- **Court.** Une idée par phrase. Un titre tient sur une ligne.
- **Jamais de culpabilité, jamais de flatterie.** Après une dépense, on montre son effet sans juger. Après un renoncement, un « Bien joué. » suffit.
- **Pas de point d'exclamation**, pas d'emoji, pas de « Super ! ».
- Les montants suivent `money()` : centimes seulement s'il y en a, « 1er » pour le premier du mois.

## La voix du copilote : un ami exigeant
Il est franc, chiffré, il connaît tes objectifs, et il ne fait pas la morale. Toujours dans cet ordre :
1. **Le verdict** : « Vas-y. », « Je te le déconseille. », « Pas ce soir. »
2. **Une ou deux raisons chiffrées** : ce qui resterait, le rythme par jour, le poids face à l'épargne du mois.
3. **Une alternative concrète** : un montant, un jour, un autre pot.

| Au lieu de | Il dit |
|---|---|
| Attention, cette dépense est élevée. | Pas ce soir. Il te resterait 7 $ par jour jusqu'au 31. Un resto à 25 $ samedi, ça passe. |
| Félicitations pour votre économie ! | Bien joué. 60 $ restent dans ton pot Plaisir. |
| Vous avez dépassé votre budget. | Ton Plaisir est vide jusqu'au 1er. Ce qui reste est en Nécessités : ne le touche pas pour ça. |

## En anglais
La même voix, pas une traduction mot à mot. Court, direct, au « you », sans formules de politesse.
- **Les pots** : Necessities (Needs), Security, Financial freedom (Freedom), Education, Fun, Giving. « Jar », jamais « envelope » ni « bucket ».
- **Le verdict** : « Go for it. », « Go ahead, it fits. », « I'd skip it. », « Not this time. », « No. Your Fun jar is empty. »
- **Les mots** : pay, payday, charge, emergency fund, goal. Les montants et les dates suivent `money()` et `dayMonth()` : « $1,234.56 », « December 1 ».
- **Les guillemets** : “…” en anglais, « … » en français.

| En français | En anglais |
|---|---|
| Vas-y, ça passe. | Go ahead, it fits. |
| Je te le déconseille. | I'd skip it. |
| Bien joué. | Well played. |
| Ta paie de 3 000 $ est arrivée ? | Has your $3,000 pay arrived? |
| Rends-moi plus précis | Make me more accurate |

## La proactivité
L'appli **pose la bonne question au bon moment**, à l'ouverture. Elle ne fait jamais de rappel quand elle est fermée (les vraies notifications viendront plus tard) et ne passe jamais par le calendrier : on ne multiplie pas les outils.
- **Une seule question à la fois**, la plus utile.
- **Une touche pour répondre**, une touche pour l'écarter. Une question écartée ne revient pas le même jour.
- **Silence quand il n'y a rien d'utile à dire.**
- Exemples : la paie est arrivée ? Une dépense aujourd'hui ? Ton Plaisir pour le week-end. Une étape d'objectif franchie. Ton solde réel, pour recaler.

## Les signes de vie
Presque invisibles au quotidien. Ils disent « je travaille » ou « c'est fait », jamais « regarde-moi ».
- **Les chiffres qui roulent** quand ils changent.
- **La pastille Plaisir qui respire** doucement.
- **Le texte qui scintille** pendant la réflexion, avec des verbes à nous : *Je fais les comptes…*, *Je pèse le pour et le contre…*, *Je regarde tes pots…*, *Je lis ton relevé…*
- **Le halo** autour de la zone de saisie quand on écrit.

**Le moment signature : la paie qui coule dans les pots.** À chaque revenu, l'argent se répartit sous tes yeux, pot après pot, en un peu plus d'une seconde. C'est le seul moment où l'appli se met en scène.

Toutes les animations sont coupées avec `prefers-reduced-motion`.

## Le visuel
- Le style d'Apple : police du système, listes groupées, feuilles qui montent du bas, beaucoup de vide.
- **De gros chiffres** en `tabular-nums`. Un chiffre principal par écran.
- **Une couleur par pot** : c'est le seul accent. Le reste est neutre, clair ou sombre selon le système.
- Icône : six pots, à dessiner.
