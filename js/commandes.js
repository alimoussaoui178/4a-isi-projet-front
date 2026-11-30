// Commandes : bouton « Commander » sous le catalogue et section « Mes commandes ».
// Il faut être connecté : callApi() envoie le token (voir api.js).
//
// Parcours d'un clic sur « Commander » :
// placeOrder() -> readCart() -> callApi("/orders", "POST", ...) -> showOrderSuccess()
//              -> loadCatalogue() (stock à jour) et loadMyOrders() (historique)

// Statuts renvoyés par l'API, traduits pour l'affichage
const STATUS_NAMES = {
  pending: "En attente",
  picked_up: "Retirée",
  no_show: "Non retirée",
  cancelled: "Annulée",
};

function startOrders() {
  document.getElementById("order-button").addEventListener("click", placeOrder);
  document.getElementById("orders-refresh").addEventListener("click", loadMyOrders);
}

// Lit les champs « Quantité » du catalogue et renvoie les lignes de la commande
function readCart() {
  const items = [];
  // Seulement les champs du catalogue (le tableau admin a aussi des champs nombre)
  for (const input of document.querySelectorAll("#catalogue input.quantity")) {
    const quantity = Number(input.value);
    if (quantity > 0) {
      items.push({ kind: input.dataset.kind, item_id: Number(input.dataset.id), quantity: quantity });
    }
  }
  return items;
}

async function placeOrder() {
  if (selectedClosing) {
    showResult("order-message", "Commande impossible : la cantine est fermée ce jour-là. Choisissez une autre date.", true);
    return;
  }
  const items = readCart();
  if (items.length === 0) {
    showResult("order-message", "Indiquez au moins une quantité dans le catalogue.", true);
    return;
  }

  const button = document.getElementById("order-button");
  button.disabled = true;
  showResult("order-message", "Envoi de la commande…", false);
  try {
    const order = await callApi("/orders", "POST", { pickup_date: selectedDate(), items: items });
    showOrderSuccess(order);
    await loadCatalogue(); // le stock a baissé, et les quantités repartent à 0
    await loadMyOrders();
  } catch (error) {
    // La saisie du catalogue n'est pas effacée : l'utilisateur peut corriger et réessayer.
    handleExpiredSession(error);
    showResult("order-message", orderErrorMessage(error), true);
  } finally {
    button.disabled = false;
  }
}

function showOrderSuccess(order) {
  showResult(
    "order-message",
    "Commande n°" + order.id + " enregistrée pour le " + formatDate(order.pickup_date) +
      ". Total : " + formatPrice(order.total_cents) + ", à payer au retrait.",
    false,
  );
}

function orderErrorMessage(error) {
  if (error.status === 401) {
    return "Vous devez être connecté pour commander.";
  }
  if (error.status === 409) {
    return "Commande refusée : " + error.message + ". Diminuez la quantité.";
  }
  if (error.status === 400) {
    return "Commande refusée : " + error.message + ".";
  }
  return error.message;
}

async function loadMyOrders() {
  if (!getToken()) {
    return;
  }
  showResult("orders-message", "Chargement…", false);
  try {
    const orders = await callApi("/users/me/orders");
    showMyOrders(orders);
    showMessage("orders-message", "");
  } catch (error) {
    handleExpiredSession(error);
    showResult("orders-message", error.message, true);
  }
}

function showMyOrders(orders) {
  const tbody = document.querySelector("#orders-table tbody");
  tbody.replaceChildren();
  if (orders.length === 0) {
    tbody.append(makeEmptyRow(6, "Aucune commande pour le moment."));
  }
  for (const order of orders) {
    const row = document.createElement("tr");
    row.append(
      makeCell(order.id),
      makeCell(order.pickup_date),
      makeCell(STATUS_NAMES[order.status] || order.status),
      makeOrderLinesCell(order.items),
      makeCell(formatPrice(order.total_cents)),
      makeCancelCell(order),
    );
    tbody.append(row);
  }
}

// Une ligne par article, avec le prix unitaire enregistré par le serveur au moment de la commande
function makeOrderLinesCell(items) {
  const list = document.createElement("ul");
  for (const item of items) {
    const kind = item.kind === "menu" ? "menu " : "";
    list.append(makeListItem(item.quantity + " × " + kind + item.name + " à " + formatPrice(item.unit_price_cents)));
  }
  const cell = document.createElement("td");
  cell.append(list);
  return cell;
}

// Bouton « Annuler » : seulement pour une commande en attente dont la date n'est pas passée.
// Deux clics : « Annuler » puis « Confirmer l'annulation » (voir makeConfirmButton dans outils.js).
function makeCancelCell(order) {
  const cell = document.createElement("td");
  if (order.status === "pending" && order.pickup_date > isoDate(0)) {
    cell.append(makeConfirmButton("Annuler", "Confirmer l'annulation", () => cancelOrder(order.id)));
  }
  return cell;
}

async function cancelOrder(orderId) {
  try {
    await callApi("/orders/" + orderId, "DELETE"); // 204 : pas de contenu
    await loadMyOrders();
    await loadCatalogue(); // le stock des produits est rendu
    // Message à côté du tableau « Mes commandes », après le rechargement qui l'efface
    showResult("orders-message", "Commande n°" + orderId + " annulée.", false);
  } catch (error) {
    handleExpiredSession(error);
    showResult("orders-message", error.message, true);
  }
}

// À la déconnexion : on n'affiche plus les commandes du compte précédent
function clearMyOrders() {
  document.querySelector("#orders-table tbody").replaceChildren();
  showMessage("order-message", "");
}
