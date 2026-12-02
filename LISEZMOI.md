# Forge · installer l'application sur ta tablette Android

Forge est une application web installable (PWA). Une fois installée, elle a son icône sur l'écran d'accueil, s'ouvre en plein écran et fonctionne sans Internet. Tes séances sont enregistrées sur la tablette.

Il y a deux étapes : mettre l'application en ligne gratuitement (une seule fois, environ 10 minutes), puis l'installer depuis Chrome.

L'étape 1 est plus simple sur un ordinateur. Sur la tablette, si un bouton n'apparaît pas, active « Version pour ordinateur » dans le menu ⋮ de Chrome.

## 1. Mettre Forge en ligne avec GitHub Pages (gratuit)

1. **Crée un compte** sur https://github.com/signup : e-mail, mot de passe et pseudo. Ton pseudo fera partie de l'adresse de l'appli.
2. **Crée un dépôt :** touche le **+** en haut à droite, puis **New repository**.
   - Nom : `forge`
   - Coche **Public**.
   - Touche **Create repository**.
3. **Envoie les fichiers :**
   - Sur la page du dépôt, touche le lien **uploading an existing file**.
   - Décompresse d'abord le fichier `forge-app.zip`. Avec l'application *Fichiers* d'Android : appui long sur le zip, puis *Extraire*.
   - Sélectionne **tous les fichiers du dossier `forge`**, mais pas le dossier lui-même. Il y en a 15 : `index.html`, `app.js`, `sw.js`, `manifest.webmanifest`, les icônes, etc.
   - Touche **Commit changes**.
4. **Active la publication :**
   - Va dans **Settings**, puis **Pages** dans le menu de gauche.
   - Dans *Source*, choisis **Deploy from a branch**.
   - Dans *Branch*, choisis **main** et **/ (root)**, puis **Save**.
5. **Attends 1 à 2 minutes**, puis recharge la page. L'adresse de ton appli s'affiche, sous la forme :
   `https://TON-PSEUDO.github.io/forge/`

## 2. Installer Forge sur la tablette

1. Ouvre cette adresse dans **Chrome** sur la tablette.
2. Touche le menu **⋮**, puis **Installer l'application** (ou « Ajouter à l'écran d'accueil », puis **Installer**). Un bouton *Installer* apparaît aussi dans l'onglet **Profil** de Forge.
3. L'icône Forge apparaît sur l'écran d'accueil. À partir de là, plus besoin d'Internet pour s'entraîner.

## 3. (Facultatif) Obtenir un fichier APK

1. Va sur https://www.pwabuilder.com et colle l'adresse de ton appli.
2. Touche **Package for stores**, puis **Android**, puis **Generate Package**, et télécharge le zip.
3. Dans ce zip, ouvre le fichier `.apk` sur la tablette. Android demande d'autoriser l'installation d'applications de cette source : accepte.
4. Garde aussi le fichier de signature (*signing key*) fourni dans le zip : il servira pour installer une mise à jour de l'APK.

## Tes données

- Tout est enregistré **sur la tablette**. Dans **Profil**, puis **Exporter**, puis **Enregistrer un fichier**, tu crées une sauvegarde. Garde-la dans Google Drive.
- **Si tu as déjà des séances dans la version Claude :**
  - Dans la version Claude, va dans Profil, puis Exporter, puis **Copier le texte**.
  - Dans l'appli installée, va dans Profil, puis Importer, et colle le texte.
- Pour **mettre à jour** l'appli : remplace les fichiers dans ton dépôt GitHub (Add file, puis Upload files). La tablette récupère la nouvelle version à la prochaine ouverture avec Internet.

## Pendant les séances

L'écran reste allumé automatiquement pendant une séance, pour que le chrono de repos et les bips fonctionnent.
