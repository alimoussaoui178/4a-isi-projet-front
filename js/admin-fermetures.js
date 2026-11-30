// Administration des jours de fermeture (admin seulement) :
//   GET /api/closing-days?start=...&end=...   -> jours fermés de la période (public)
//   POST /api/closing-days                    -> {date, reason} ; 409 si le jour est déjà fermé
//   DELETE /api/closing-days/{date}           -> 204 : le jour est rouvert
// Un jour fermé : pas de menus ce jour-là, et le back refuse les commandes (400).

function startAdminClosings() {
  document.getElementById("closing-form").addEventListener("submit", createClosing);
  document.getElementById("closing-date").min = isoDate(0); // le back refuse une date passée
}

async function loadAdminClosings() {
  if (!isAdmin()) {
    return;
  }
  showResult("closings-message", "Chargement…", false);
  try {
    const closings = await callApi("/closing-days?start=" + isoDate(0) + "&end=" + isoDate(365));
    showAdminClosings(closings);
    showMessage("closings-message", "");
  } catch (error) {
    handleExpiredSession(error);
    showResult("closings-message", adminErrorMessage(error), true);
  }
}

function showAdminClosings(closings) {
  const tbody = document.querySelector("#admin-closings-table tbody");
  tbody.replaceChildren();
  if (closings.length === 0) {
    tbody.append(makeEmptyRow(3, "Aucune fermeture prévue dans l'année."));
  }
  for (const day of closings) {
    const row = document.createElement("tr");
    row.append(
      makeCell(day.date),
      makeCell(day.reason || ""),
      makeCellWith(makeButton("Rouvrir", () => deleteClosing(day))),
    );
    tbody.append(row);
  }
}

async function createClosing(event) {
  event.preventDefault();
  const form = event.target;
  const body = { date: form.date.value, reason: form.reason.value.trim() || null };
  if (body.date === "" || body.date < isoDate(0)) {
    showResult("closings-message", "Choisissez une date à partir d'aujourd'hui.", true);
    return;
  }
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    await callApi("/closing-days", "POST", body);
    form.reset();
    await refreshClosings("Cantine fermée le " + formatDate(body.date) + ".");
  } catch (error) {
    handleExpiredSession(error);
    const message = error.status === 409 ? "Ce jour est déjà fermé." : adminErrorMessage(error);
    showResult("closings-message", message, true);
  } finally {
    button.disabled = false;
  }
}

async function deleteClosing(day) {
  if (!confirm("Rouvrir la cantine le " + formatDate(day.date) + " ?")) {
    return;
  }
  try {
    await callApi("/closing-days/" + day.date, "DELETE"); // 204 : pas de contenu
    await refreshClosings("Cantine rouverte le " + formatDate(day.date) + ".");
  } catch (error) {
    handleExpiredSession(error);
    showResult("closings-message", adminErrorMessage(error), true);
  }
}

// Le catalogue public affiche aussi les fermetures : on le recharge
async function refreshClosings(message) {
  await loadAdminClosings();
  await loadCatalogue();
  showResult("closings-message", message, false);
}

function clearAdminClosings() {
  document.querySelector("#admin-closings-table tbody").replaceChildren();
  showMessage("closings-message", "");
}
