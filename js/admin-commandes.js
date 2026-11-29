// Commandes d'un jour de retrait (admin seulement), pour le service au comptoir :
//   GET /api/orders?date=YYYY-MM-DD          -> commandes de ce jour
//   PATCH /api/orders/{id}/status            -> {"status": "picked_up"} ou {"status": "no_show"}

function startDayOrders() {
  const dateInput = document.getElementById("day-orders-date");
  dateInput.value = isoDate(0); // aujourd'hui : le jour du retrait au comptoir
  dateInput.addEventListener("change", loadDayOrders);
  document.getElementById("day-orders-refresh").addEventListener("click", loadDayOrders);
}

async function loadDayOrders() {
  const date = document.getElementById("day-orders-date").value;
  if (!isAdmin() || date === "") {
    return;
  }
  showResult("day-orders-message", "Chargement…", false);
  try {
    const orders = await callApi("/orders?date=" + date);
    showDayOrders(orders);
    showMessage("day-orders-message", "");
  } catch (error) {
    handleExpiredSession(error);
    showResult("day-orders-message", adminErrorMessage(error), true);
  }
}

function showDayOrders(orders) {
  const tbody = document.querySelector("#day-orders-table tbody");
  tbody.replaceChildren();
  if (orders.length === 0) {
    tbody.append(makeEmptyRow(6, "Aucune commande pour ce jour."));
  }
  for (const order of orders) {
    const row = document.createElement("tr");
    row.append(
      makeCell(order.id),
      makeCell(adminUsernames[order.user_id] || "compte n°" + order.user_id),
      makeCell(STATUS_NAMES[order.status] || order.status),
      makeOrderLinesCell(order.items),
      makeCell(formatPrice(order.total_cents)),
      makeStatusCell(order),
    );
    tbody.append(row);
  }
}

// Une commande annulée ne change plus de statut (le back répond 400)
function makeStatusCell(order) {
  if (order.status === "cancelled") {
    return makeCell("");
  }
  return makeCellWith(
    makeButton("Retirée", () => setOrderStatus(order, "picked_up")),
    makeButton("Non retirée", () => setOrderStatus(order, "no_show")),
  );
}

async function setOrderStatus(order, status) {
  try {
    await callApi("/orders/" + order.id + "/status", "PATCH", { status: status });
    await loadDayOrders();
    showResult("day-orders-message", "Commande n°" + order.id + " : " + STATUS_NAMES[status] + ".", false);
  } catch (error) {
    handleExpiredSession(error);
    showResult("day-orders-message", adminErrorMessage(error), true);
  }
}

function clearDayOrders() {
  document.querySelector("#day-orders-table tbody").replaceChildren();
  showMessage("day-orders-message", "");
}
