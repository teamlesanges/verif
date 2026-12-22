# Les Anges · Vérification FiveM et GTA V

Le projet contient la page joueur, le scanner local, le tableau de bord gérant, le serveur et le schéma de base de données. Le lien joueur est public. Seuls les gérants connectés peuvent consulter les rapports.

## Mettre tout le site en ligne

Utilise un compte Cloudflare et Node.js 22.13 ou plus récent. Sous Windows, ouvre le dossier décompressé qui contient package.json, clique dans la barre d’adresse de l’Explorateur, tape powershell et appuie sur Entrée.

Exécute ces commandes une par une dans ce dossier.

~~~powershell
npm.cmd ci
npx.cmd wrangler login
npm.cmd run deploy
npx.cmd wrangler secret put MANAGER_PASSWORD
~~~

Autorise la connexion dans ton navigateur. Si Cloudflare le demande, choisis ton sous-domaine workers.dev et accepte la création de la base D1. Utilise un compte où le nom les-anges-verif est disponible pour éviter de remplacer un projet existant. La configuration se trouve dans wrangler.jsonc.

À la dernière commande, saisis un nouveau mot de passe solide et unique, puis valide. Il reste sur le serveur. Tant que ce secret manque, le serveur refuse les rapports et la connexion. La nouvelle base démarre vide et les tables sont créées automatiquement. Aucune ancienne donnée n'est importée.

Ouvre l’adresse HTTPS affichée au déploiement. Teste « Espace gérant », puis l’envoi depuis une fenêtre privée, avant de distribuer le lien. Tu peux conserver cette adresse pour toute la team. Vérifie les quotas de ton offre avant de la diffuser.

## Utiliser aussi une adresse GitHub Pages pour les joueurs

Cette étape est facultative. Le serveur précédent reste nécessaire. La configuration cible le compte romainpirenne583-cloud et le dépôt public les-anges.

1. Dans le dossier du projet, crée le fichier .env.pages.local avec une ligne VITE_REPORT_SERVER=https://ton-serveur.workers.dev en remplaçant l’adresse par celle obtenue, sans barre finale. Cette valeur est publique. N’y mets jamais le mot de passe.
2. Lance npm.cmd run build:pages.
3. Dans le dépôt GitHub public les-anges, place uniquement le contenu de dist/pages à la racine de la branche main. Le fichier index.html doit y être directement visible. Garde le dossier assets entier.
4. Dans Settings → Pages, choisis Deploy from a branch, main, /(root) et enregistre. Attends que GitHub confirme la publication.
5. Ouvre https://romainpirenne583-cloud.github.io/les-anges/ et teste l’envoi. Le bouton gérant ouvre le serveur dans un autre onglet.

Si tu changes de compte GitHub, adapte playerOrigin dans worker/api.ts et les deux tests d’API puis redéploie le serveur. Si tu changes de dépôt, adapte base dans vite.config.ts et reconstruis la page. Pour conserver le projet complet sur GitHub, utilise un dépôt privé distinct. Ne publie jamais .dev.vars, .env, .wrangler ou une copie de la base.

## Essayer sur ton PC

Après npm.cmd ci, crée un fichier .dev.vars contenant une seule ligne MANAGER_PASSWORD= suivie d’un mot de passe fictif. Exécute npm.cmd run dev et ouvre http://127.0.0.1:8787. Dans un deuxième terminal, exécute npm.cmd test pour le scanner et npm.cmd run test:worker pour le cycle de vie des rapports. Les tests de serveur utilisent uniquement cette adresse locale.

## Fonctionnement

Les joueurs choisissent ou déposent leurs dossiers. Le navigateur analyse les noms et certaines configurations lisibles. Seul le rapport validé part vers le serveur. Les archives RPF et exécutables sont examinés par nom. Le scanner ne lit pas la mémoire et ne prouve ni la triche ni l’absence de triche. Un rapport fourni par un joueur peut être modifié. Vérifie les indices avant toute décision.

Les rapports restent consultables 30 jours. Le serveur autonome programme un nettoyage quotidien. Les sessions gérant expirent après deux heures et sont liées à l’adresse IP. Les polices et leurs licences sont dans public. Le code de l’interface se trouve dans app, le scanner dans lib, les routes dans worker et le schéma dans db.
