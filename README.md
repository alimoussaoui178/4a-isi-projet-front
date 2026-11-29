# 4a-isi-projet-front

Projet Pol-eat-heck (partie front) : interface web en HTML, CSS et JavaScript, sans framework ni outil de build.

## Collaborateurs

- [alimoussaoui178](https://github.com/alimoussaoui178)
- [shawskyy](https://github.com/shawskyy)
- [simosaj](https://github.com/simosaj)
- [mouaad009](https://github.com/mouaad009)
- [esirem-chassel](https://github.com/esirem-chassel) (enseignant)

## Autres dépôts

- [4a-isi-projet-db](https://github.com/alimoussaoui178/4a-isi-projet-db) : schéma SQLite et données de test
- [4a-isi-projet-front](https://github.com/alimoussaoui178/4a-isi-projet-front) : ce dépôt
- [4a-isi-projet-back](https://github.com/alimoussaoui178/4a-isi-projet-back) : API FastAPI, qui sert aussi ce front

## Lancer le front

Le front appelle l'API avec des URL relatives (`/api/products`…). Il doit donc être servi par FastAPI, sur la même origine que l'API. Le back inclut ce dépôt en sous-module dans son dossier `front/` et le sert sur `/` : voir le README du back.

Pour tester une version du front qui n'est pas encore dans le sous-module, lancer le back en indiquant le dossier de ce dépôt (PowerShell, venv du back actif) :

```powershell
$env:POLIEATHECK_FRONT_DIR = "C:\chemin\vers\4a-isi-projet-front"
fastapi dev
```

Puis ouvrir http://localhost:8000/.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | Structure de la page |
| `style.css` | Mise en forme simple, utilisable sur téléphone |
| `js/outils.js` | Prix en euros, dates, jours de la semaine |
| `js/api.js` | `callApi()` : appel fetch, token, réponses 204 et erreurs FastAPI |
| `js/catalogue.js` | Catalogue public : produits, menus du jour, fermetures |
| `js/compte.js` | Inscription (mot de passe affiché une fois), connexion, déconnexion, mot de passe, affichage selon le rôle |
| `js/commandes.js` | Bouton « Commander » (POST /api/orders), « Mes commandes » et annulation d'une commande en attente |
| `js/admin.js` | Administration des produits (admin seulement) : création, modification du prix, du stock et de la disponibilité, suppression (409 : proposer de rendre indisponible) |
| `js/main.js` | Démarrage de la page |
