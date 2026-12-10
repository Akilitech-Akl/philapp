# Philapp × Firebase — mise en place

Une seule fois, avec le compte Google du propriétaire de l'application.

## 1. Créer le projet
1. https://console.firebase.google.com → **Ajouter un projet** → nom : `Philapp CMP`.
2. Page d'accueil du projet → icône **`</>`** (application Web) → nom `Philapp` → copier le bloc `firebaseConfig`.
3. Le coller dans `js/config.js` à la place de `firebase: null` (cette configuration n'est pas secrète).

## 2. Connexions
**Authentication** → *Commencer* → activer **Google**, **Adresse e-mail/Mot de passe** et, si souhaité, **Téléphone**
(les SMS sont facturés par Google).
Puis *Paramètres* → *Domaines autorisés* → ajouter `akilitech-akl.github.io`.

## 3. Base de données
**Firestore Database** → *Créer* → mode **production** → région `eur3` (Europe).
Onglet **Règles** → remplacer tout par le contenu de [`firestore.rules`](firestore.rules) → **Publier**.

## 4. Fichiers (podcasts, chants, photos)
Passer à l'offre **Blaze** (quota gratuit de 5 Go ; créer une alerte de budget à 1 $).
**Storage** → *Commencer* → onglet **Règles** → coller [`storage.rules`](storage.rules) → **Publier**
(accepter l'autorisation « accès inter-services à Firestore » si Firebase la propose).

## 5. Notifications
⚙️ *Paramètres du projet* → **Cloud Messaging** → *Certificats Web Push* → **Générer** →
copier la clé dans `js/config.js` → `vapidKey: "…"`.

Envoi automatique : ⚙️ *Paramètres du projet* → **Comptes de service** → *Générer une nouvelle clé privée*.
Dans GitHub : dépôt `philapp` → *Settings* → *Secrets and variables* → *Actions* → **New repository secret**
→ nom `FIREBASE_SERVICE_ACCOUNT`, valeur = tout le contenu du fichier JSON. Ne jamais publier ce fichier.
L'action « Notifications » envoie les messages en attente toutes les 5 minutes.

## 6. Devenir super administrateur
1. Ouvrir https://akilitech-akl.github.io/philapp/admin/ et se connecter.
2. La page affiche votre identifiant. Dans **Firestore** → *Commencer une collection* → `roles` →
   ID du document = cet identifiant → champ `role` (chaîne) = `super`.
3. Recharger la page : le tableau de bord complet s'ouvre.
Ensuite, ajoutez l'équipe depuis **Équipe et accès** (la personne doit s'être connectée une fois dans l'application).

## Rôles
| Rôle | Peut faire |
|---|---|
| `super` | tout : contenus, notifications, liste des inscrits (export Excel), équipe |
| `editor` | annonces, podcasts, chants, albums photo, notifications — sans voir les inscrits |

Les règles de sécurité sont vérifiées par Google : un éditeur ne peut pas lire les inscrits, même en contournant l'interface.
