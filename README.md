# Voltéa – jeu de gestion d'entreprise pour la classe

Chaque élève scanne un QR code, crée son entreprise (nom, logo, couleur), puis dirige une PME d'électronique pendant un an, en 12 chapitres (environ 20 à 25 minutes avec un minuteur de 60 s).
L'animateur gère le rythme depuis son panneau : il ouvre et clôt les votes, et envoie des « flash infos » drôles qui touchent toute la classe.
À la fin, chaque élève obtient une fin, un score et son parcours sous forme de flowchart, comme dans Detroit: Become Human. Le panneau animateur affiche le classement et le parcours de toute la classe.

## Les deux adresses

- **Élèves** : `https://ton-adresse/`, ou le QR code, ou le code à 6 chiffres affiché au tableau
- **Tableau (projecteur)** : `https://ton-adresse/ecran`. Il affiche seulement ce que la classe doit voir.
- **Animateur (ton téléphone)** : `https://ton-adresse/animateur`. Tous les boutons sont là : avancer la partie, flash infos, choix de ce qu'affiche le tableau à la fin.

Les deux pages demandent le code animateur (`HOST_CODE`, par défaut `voltea`). Il reste mémorisé sur chaque appareil.

## Option 1 : mettre en ligne gratuitement sur Render (recommandé)

1. Crée un compte sur https://github.com et un nouveau dépôt (par exemple `voltea`).
2. Envoie-y tous les fichiers de ce dossier, sauf `node_modules`. Tu peux le faire par glisser-déposer avec « Add file → Upload files ».
3. Crée un compte sur https://render.com, puis clique sur **New → Web Service** et connecte ton dépôt GitHub.
4. Renseigne les réglages :
   - Runtime : **Node**
   - Build Command : `npm install`
   - Start Command : `npm start`
   - Instance type : **Free**
5. Dans **Environment**, ajoute la variable `HOST_CODE` avec ton propre code secret, pour que les élèves ne puissent pas ouvrir le panneau animateur.
6. Clique sur **Deploy**. Render te donne une adresse du type `https://voltea-xxxx.onrender.com`.

⚠️ Sur l'offre gratuite, le serveur s'endort après 15 minutes sans visite et met environ 1 minute à se réveiller. **Ouvre la page animateur 5 minutes avant le cours.**
Si le serveur redémarre, la partie en cours est perdue.

## Option 2 : lancer sur ton ordinateur (même Wi-Fi que la classe)

1. Installe Node.js (version 18 ou plus) : https://nodejs.org
2. Dans ce dossier, lance :
   ```
   npm install
   npm start
   ```
3. Ouvre `http://localhost:3000/animateur`. Le QR code utilise automatiquement l'adresse IP de ton ordinateur sur le réseau.

Attention : beaucoup de Wi-Fi d'établissement empêchent les appareils de communiquer entre eux. Dans ce cas, passe par Render ou par le partage de connexion de ton téléphone.

## Déroulement d'une partie

Sur l'ordi du tableau, ouvre `/ecran`. Sur ton téléphone, ouvre `/animateur` : c'est ta télécommande, la classe ne la voit pas.
Choisis un **minuteur de vote** (30 s à 2 min, ou Manuel). À la fin du temps, le vote se clôt tout seul. Le bouton « +15 s » rallonge le vote en cours.


1. Projette la page animateur. Le QR code s'affiche et les entreprises apparaissent au fur et à mesure qu'elles rejoignent.
2. **Lancer la partie** : le chapitre 1 s'affiche sur tous les téléphones. Le projecteur montre le nombre de réponses en direct.
3. **Clore le vote** : chaque élève voit la conséquence de son choix, ses jauges mises à jour et le choix de la classe en pourcentages.
4. **Chapitre suivant**, et ainsi de suite jusqu'au chapitre 12, puis **Voir les résultats**.
5. Aux résultats, trois onglets : podium et classement, parcours de la classe (flowchart, avec le chemin d'un élève au choix), et questions de débrief.

Pendant un vote, tu peux ajouter un **choix miracle** depuis ta télécommande : une option surprise en doré, avec un titre, des effets, des étoiles « bon choix » et une photo de ton téléphone.

Tu peux envoyer un **flash info** à tout moment, avec une photo si tu veux, et choisir les entreprises qui subissent l'effet (ou toute la classe). C'est un texte libre avec un effet sur l'argent, le moral ou la réputation, ou l'un des événements tout prêts. Il s'affiche sur tous les téléphones et compte dans les scores.

Un élève qui ne répond pas à temps reçoit le choix par défaut, sans points de « bon choix ».
Un élève qui recharge sa page retrouve sa partie, sur le même téléphone et le même navigateur.

## Le score

- **Bons choix** : chaque option vaut de 0 à 3 étoiles, et chaque étoile rapporte 10 points.
- **Trésorerie nette** (prêt non remboursé déduit) : 1 point par tranche de 1 000 €, entre −40 et +60.
- **Moral et réputation** : la moitié de chaque jauge.
- **Redressement judiciaire** : −30 points si le compte passe dans le rouge en cours d'année.

## Personnaliser

Tout le scénario se trouve dans `public/game.js`, dans le tableau `CH` : textes, montants, étoiles (`p`) et conséquences (`fx`).
Les flash infos tout prêts se trouvent en haut de `public/host.js`, dans `PRESETS`.
Le nombre de chapitres est lu automatiquement dans `game.js`.

Les photos sont gardées en mémoire sur le serveur : elles disparaissent s'il redémarre.
