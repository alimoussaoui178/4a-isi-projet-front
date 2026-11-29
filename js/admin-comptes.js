// Administration des comptes (admin seulement) :
//   GET /api/users                      -> tous les comptes
//   PATCH /api/users/{id}/block         -> {"blocked": true} ou {"blocked": false}
// Un compte bloqué ne peut plus se connecter (le login répond 403).

// Nom de chaque compte, par numéro : sert aussi au tableau « Commandes du jour »
let adminUsernames = {};

async function loadAdminUsers() {
  if (!isAdmin()) {
    return;
  }
  showResult("users-message", "Chargement…", false);
  try {
    const users = await callApi("/users");
    adminUsernames = {};
    for (const user of users) {
      adminUsernames[user.id] = user.username;
    }
    showAdminUsers(users);
    showMessage("users-message", "");
  } catch (error) {
    handleExpiredSession(error);
    showResult("users-message", adminErrorMessage(error), true);
  }
}

function showAdminUsers(users) {
  const tbody = document.querySelector("#admin-users-table tbody");
  tbody.replaceChildren();
  for (const user of users) {
    const row = document.createElement("tr");
    row.append(
      makeCell(user.username),
      makeCell(user.role === "admin" ? "administrateur" : "utilisateur"),
      makeCell(user.is_blocked ? "Bloqué" : "Actif"),
      makeBlockCell(user),
    );
    tbody.append(row);
  }
}

// Pas de bouton sur sa propre ligne : le back refuse qu'un admin se bloque lui-même.
function makeBlockCell(user) {
  if (user.id === currentUser.id) {
    return makeCell("(vous)");
  }
  const text = user.is_blocked ? "Débloquer" : "Bloquer";
  return makeCellWith(makeButton(text, () => setBlocked(user, !user.is_blocked)));
}

async function setBlocked(user, blocked) {
  try {
    await callApi("/users/" + user.id + "/block", "PATCH", { blocked: blocked });
    await loadAdminUsers();
    const text = blocked ? " est bloqué." : " est débloqué.";
    showResult("users-message", "Le compte « " + user.username + " »" + text, false);
  } catch (error) {
    handleExpiredSession(error);
    showResult("users-message", adminErrorMessage(error), true);
  }
}

function clearAdminUsers() {
  document.querySelector("#admin-users-table tbody").replaceChildren();
  showMessage("users-message", "");
  adminUsernames = {};
}
