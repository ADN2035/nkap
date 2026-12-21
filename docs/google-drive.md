# Activer Google Drive

Sans configuration, Nkap fonctionne sur l'appareil uniquement. Pour synchroniser téléphone et ordinateur via Google Drive, il faut un **identifiant client OAuth** Google (gratuit).

1. Aller sur la [console Google Cloud](https://console.cloud.google.com/) et créer un projet (par exemple « Nkap »).
2. **API et services → Bibliothèque** : activer **Google Drive API**.
3. **API et services → Écran de consentement OAuth** :
   - Type d'utilisateur : *Externe*.
   - Nom de l'application, adresse d'assistance.
   - Champ d'application (scope) : `https://www.googleapis.com/auth/drive.file` uniquement. L'application ne voit que les fichiers qu'elle a créés.
   - Tant que l'application est en mode *Test*, ajouter les comptes Google autorisés (jusqu'à 100) dans *Utilisateurs test*.
4. **API et services → Identifiants → Créer des identifiants → ID client OAuth** :
   - Type : *Application Web*.
   - Origines JavaScript autorisées : l'adresse où l'application est servie, par exemple `http://localhost:8790` pour les tests et `https://<utilisateur>.github.io` en production.
5. Copier l'identifiant (il finit par `.apps.googleusercontent.com`) dans `js/config.js` :
   ```js
   export const GOOGLE_CLIENT_ID = '1234-abcd.apps.googleusercontent.com';
   ```

Cet identifiant n'est pas un secret : il est visible dans le code de toute application web.

## Pour l'ouvrir à d'autres personnes
Passer l'écran de consentement en mode *Production*. Avec le seul scope `drive.file`, Google demande une vérification de la marque (nom, logo, politique de confidentialité), plus légère que pour un accès complet au Drive.

## Limites connues (V1)
- Le jeton Google dure environ une heure. Quand il expire, l'application affiche « Reconnecter Google Drive » : une touche suffit.
- En cas de modifications simultanées sur deux appareils, la version la plus récente l'emporte.
