# Philapp · CMP Lubumbashi

Application de lecture biblique quotidienne du **Centre Missionnaire Philadelphie de Lubumbashi**.
C'est une application web installable (PWA) : on l'ouvre via un lien, puis on l'ajoute à l'écran d'accueil du téléphone, Android ou iPhone. Elle fonctionne ensuite comme une application.

**Ouvrir l'application : https://akilitech-akl.github.io/philapp/**  
**Télécharger pour Android (APK) : https://akilitech-akl.github.io/philapp/android/**

## Fonctionnalités

| Module | Contenu |
|---|---|
| **Aujourd'hui** | Verset du jour (texte + écoute audio), lecture du jour selon le guide 2027, progression, série de jours, fiche du livre en cours, méthode LAMPE, culte en direct, vidéos récentes |
| **Lecture du jour** | Chapitres complets, lecture audio verset par verset, surlignage en 4 couleurs, favoris, copier et partager, et à côté du texte le formulaire « Mes pensées du jour » (6 étapes LAMPE), enregistré automatiquement |
| **Bible** | 66 livres, 12 versions (Louis Segond 1910, Semeur, Parole de Vie, NBS, Darby, KJV, NKJV, NIV, NLT, ESV, WEB, Swahili). Chaque version se télécharge pour une lecture hors ligne (environ 2 Mo). Recherche en ligne ou hors ligne. Dictionnaire Strong (grec/hébreu) avec la KJV |
| **Plan 2027** | Guide du Cénacle : toute la Bible en 365 jours, avec le verset du jour, les jours de rattrapage et une case à cocher par jour. Guide anglais : les épîtres de Paul. Fiches des 66 livres (introduction, verset clé, « le saviez-vous », idée reçue / réalité, comment le livre révèle Jésus, questions de groupe) |
| **Journal** | Notes spirituelles par catégories (méditation, révélation, prière, prédication…), verset associé, date automatique |
| **Édification** | Vidéos YouTube de CMP Lubumbashi (enseignements, cultes, veillées), le direct, et un lecteur audio prêt pour des podcasts mp3 |
| **Église** | Présentation, pasteurs, programme hebdomadaire, agenda, adresse et itinéraire, demande de prière, réseaux sociaux |
| **Lecture** | `js/versets.js` (surlignés, à mémoriser, favoris) et `js/swipe.js` (changer de chapitre au doigt) |
| **Guide de départ** | `js/guide.js` (montre les éléments dans l'application ; revoir depuis la FAQ ou les Paramètres) |
| **Mes notes** | `js/carnet.js` (carnet par mois et semaine, brouillon, envoi à une personne) |
| **Livres et plan** | `js/livres.js` (plan de lecture, présentation des livres) |
| **Lecteur audio** | `js/player.js` : barre toujours présente sur les pages de lecture, l'écoute continue d'une page à l'autre ; lecteur homme (WordProject) ou voix du téléphone |
| **Réveil spirituel** | Un seul réveil, celui du téléphone (application Android, dossier `native/`), réglé uniquement dans la page « Réveil spirituel » (`js/reveil.js`). Sur iPhone et navigateur : rappels dans le calendrier (.ics) |
| **Réglages** | Profil et photo, français / anglais, thème clair / sombre / auto, taille du texte, sauvegarde et restauration |

## Modifier les informations de l'église

Tout est dans **`js/church.js`** : pasteurs (avec photos), année de fondation, téléphone, WhatsApp, e-mail, programme, événements, vidéos, pensées du jour des pasteurs.
Un champ vide est simplement masqué dans l'application.

## Publier gratuitement sur GitHub Pages

1. Créer un compte sur github.com, puis un dépôt public, par exemple `philapp`.
2. Envoyer ce dossier :
   ```
   git remote add origin https://github.com/<compte>/philapp.git
   git push -u origin main
   ```
3. Sur GitHub : **Settings → Pages → Branch : main / (root) → Save**.
4. Le lien est `https://<compte>.github.io/philapp/`. C'est ce lien qu'on partage aux fidèles (WhatsApp, QR code…).

Installation sur le téléphone : ouvrir le lien, puis
- sur Android (Chrome) : menu ⋮ → **Installer l'application** ;
- sur iPhone (Safari) : bouton Partager → **Sur l'écran d'accueil**.

## Aller plus loin

- **Play Store** : le site publié peut être converti en application Android (.aab) avec [PWABuilder](https://www.pwabuilder.com). Il faut un compte Google Play Console (25 $, payé une seule fois).
- **Comptes / commentaires partagés** (« Pensée du jour » commentée par les fidèles) : ils demandent une version native (Capacitor) et un serveur (Firebase, par exemple). C'est la phase 2.

## Sources et droits

- Textes bibliques : API publique [bolls.life](https://bolls.life). Louis Segond 1910, Darby, KJV et WEB sont dans le domaine public. Semeur, Parole de Vie, NBS, NIV, NLT, ESV et NKJV restent protégés par le droit d'auteur : avant une diffusion officielle à grande échelle, il faut vérifier les conditions auprès des éditeurs (Biblica, Alliance Biblique Française, Société biblique de Genève…).
- Guides de lecture 2027 : Le Cénacle, département Les Amis de la Bible.
- Polices : Fraunces et Manrope (Google Fonts, licence OFL).
