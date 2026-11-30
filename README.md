# 4a-isi-projet-front

Projet Pol-eat-heck (partie front) : interface web pour réserver un repas à la cantine, en HTML, CSS et JavaScript, sans framework, sans bibliothèque et sans outil de build. Le paiement se fait sur place, au retrait.

## Collaborateurs

- [alimoussaoui178](https://github.com/alimoussaoui178)
- [shawskyy](https://github.com/shawskyy)
- [simosaj](https://github.com/simosaj)
- [mouaad009](https://github.com/mouaad009)
- [esirem-chassel](https://github.com/esirem-chassel) (enseignant)

## Les trois dépôts du projet

- [4a-isi-projet-front](https://github.com/alimoussaoui178/4a-isi-projet-front) : ce dépôt (l'interface)
- [4a-isi-projet-back](https://github.com/alimoussaoui178/4a-isi-projet-back) : API FastAPI + SQLModel, qui sert aussi ce front
- [4a-isi-projet-db](https://github.com/alimoussaoui178/4a-isi-projet-db) : schéma SQLite (`schema.sql`) et données de test (`seed.sql`)

## Fonctionnement

```mermaid
flowchart LR
    N["Navigateur<br>index.html + js/*.js"] -- "fetch /api/... (JSON, token Bearer)" --> F["FastAPI<br>routers/*.py"]
    F -- "SQLModel" --> S[("SQLite<br>polieatheck.db")]
    F -- "fichiers du front sur /" --> N
```

Le front n'est pas un serveur : ce sont des fichiers statiques. FastAPI les sert sur `/` et répond à l'API sur `/api`. Les deux sont sur la même adresse, donc le JavaScript utilise des URL relatives (`/api/products`) et il n'y a pas besoin de CORS.

## Lancer le projet

Le back inclut ce dépôt en **sous-module git** dans son dossier `front/`.

1. Cloner le back avec le front :
   ```powershell
   git clone --recurse-submodules https://github.com/alimoussaoui178/4a-isi-projet-back.git
   cd 4a-isi-projet-back
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
2. (Facultatif) créer une base avec les données de test du dépôt db (`schema.sql` puis `seed.sql`), et indiquer son chemin :
   ```powershell
   $env:POLIEATHECK_DB = "C:\chemin\vers\test.db"
   ```
   Sans cette variable, le back crée `polieatheck.db` vide au démarrage.
3. Créer un administrateur (mot de passe de 8 caractères minimum, à ne jamais mettre dans Git) :
   ```powershell
   python create_admin.py admin <mot-de-passe>
   ```
4. Lancer le serveur, puis ouvrir http://localhost:8000/ :
   ```powershell
   fastapi dev
   ```

Pour tester une version du front qui n'est pas encore dans le sous-module (par exemple une branche de ce dépôt), indiquer le dossier de ce dépôt avant de lancer le back :

```powershell
$env:POLIEATHECK_FRONT_DIR = "C:\chemin\vers\4a-isi-projet-front"
python -m uvicorn main:app --port 8000
```

Après une fusion dans `main`, mettre à jour le sous-module côté back : `git submodule update --remote front`, puis commit dans le back.

## Fichiers et fonctions

| Fichier | Rôle | Fonctions principales |
| --- | --- | --- |
| `index.html` | Structure de la page : compte, catalogue, mes commandes, administration | — |
| `style.css` | Mise en forme simple, tableaux qui défilent sur téléphone | — |
| `js/outils.js` | Prix, dates, jours de la semaine, bouton à deux clics | `formatPrice()` (450 → « 4,50 € »), `eurosToCents()`, `makeConfirmButton()`, `isoDate()`, `formatDate()`, `makeCell()`, `showMessage()` |
| `js/api.js` | Tous les appels à l'API | `callApi(path, method, body)` : fetch, token, réponse 204, erreurs FastAPI traduites ; `getToken()`, `saveToken()`, `forgetToken()` |
| `js/catalogue.js` | Catalogue public (sans compte) | `loadCatalogue()`, `showProducts()`, `showMenus()`, `showClosings()`, `clearCatalogue()` |
| `js/compte.js` | Inscription, connexion, déconnexion, mot de passe, affichage selon le rôle | `register()`, `showGeneratedPassword()`, `login()`, `logout()`, `changePassword()`, `showAccount()`, `canSee()` |
| `js/commandes.js` | Commander, « Mes commandes », annulation | `placeOrder()`, `readCart()`, `loadMyOrders()`, `showMyOrders()`, `cancelOrder()` |
| `js/admin.js` | Admin : produits (créer, modifier, supprimer ou rendre indisponible) | `loadAdminScreens()`, `loadAdminProducts()`, `saveProduct()`, `deleteProduct()`, `createProduct()` |
| `js/admin-comptes.js` | Admin : comptes (bloquer, débloquer) | `loadAdminUsers()`, `setBlocked()` |
| `js/admin-commandes.js` | Admin : commandes d'un jour (retirée, non retirée) | `loadDayOrders()`, `setOrderStatus()` |
| `js/admin-menus.js` | Admin : menus (créer, changer les jours servis et la période, supprimer) | `loadAdminMenus()`, `createMenu()`, `saveAvailability()`, `deleteMenu()` |
| `js/admin-fermetures.js` | Admin : jours de fermeture (fermer un jour, rouvrir) | `loadAdminClosings()`, `createClosing()`, `deleteClosing()` |
| `js/main.js` | Démarrage de la page | — |

## Écrans selon le rôle

| Écran | Visiteur | Utilisateur | Admin |
| --- | --- | --- | --- |
| Catalogue, menus du jour, fermetures | oui | oui | oui |
| Connexion, création de compte | oui | — | — |
| Commander, mes commandes, annuler, mot de passe | — | oui | oui |
| Administration (produits, menus, fermetures, comptes, commandes d'un jour) | — | — | oui |

Cacher un écran ne protège rien : c'est le back qui refuse. Un utilisateur simple qui appelle une route admin reçoit **403** (vérifié).

## Choix faits avec l'équipe

- **Login en JSON** : `POST /api/auth/login` avec `{"username", "password"}` (pas de formulaire OAuth2). La réponse contient `access_token` et `user`.
- **Token en `sessionStorage`** : il disparaît à la fermeture de l'onglet. Il est envoyé dans l'en-tête `Authorization: Bearer ...`. Si l'API répond 401, le front déconnecte et demande de se reconnecter.
- **Mot de passe généré par le back** à l'inscription, affiché une seule fois. L'utilisateur peut le changer ensuite.
- **Jours de la semaine : 0 = lundi ... 6 = dimanche**, comme `date.weekday()` en Python (et pas `getDay()` de JavaScript, où 0 = dimanche).
- **Prix en centimes entiers** dans l'API, affichés « 4,50 € ». **Dates au format YYYY-MM-DD.**
- **Annulation** : seulement une commande « en attente » dont la date de retrait est après aujourd'hui (`DELETE /api/orders/{id}`). Le back remet le stock.

## Ce qui reste à faire

- Mettre à jour le sous-module `front/` du back après la fusion de la pull request.
- Le back ne permet pas de modifier le nom, le prix ou les produits d'un menu (seulement ses jours et sa période) : pour changer un menu, on en crée un nouveau. Un menu déjà commandé ne peut pas être supprimé (409) ; on arrête de le servir avec une date de fin.
