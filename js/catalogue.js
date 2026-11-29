// Catalogue public : produits, menus du jour choisi et jours de fermeture.
// Aucune connexion n'est nécessaire pour cette partie.

// Numéro du dernier chargement : si l'utilisateur change de date pendant
// un chargement, on ignore la réponse de l'ancienne date.
let catalogueLoadNumber = 0;

// Fermeture de la date affichée ({date, reason}), ou null si la cantine est ouverte
let selectedClosing = null;

function startCatalogue() {
  const dateInput = document.getElementById("pickup-date");
  dateInput.min = isoDate(1); // le back n'accepte que les dates futures
  dateInput.value = isoDate(1);
  dateInput.addEventListener("change", loadCatalogue);
  document.getElementById("retry-button").addEventListener("click", loadCatalogue);
  loadCatalogue();
}

function selectedDate() {
  return document.getElementById("pickup-date").value;
}

async function loadCatalogue() {
  const date = selectedDate();
  const loadNumber = ++catalogueLoadNumber;
  document.getElementById("retry-button").hidden = true;

  if (date === "" || date < isoDate(1)) {
    clearCatalogue();
    showMessage("catalogue-message", "Choisissez une date à partir de demain.");
    return;
  }

  showMessage("catalogue-message", "Chargement…");
  try {
    const products = await callApi("/products?available=true");
    const menus = await callApi("/menus?date=" + date);
    const lastDay = date > isoDate(60) ? date : isoDate(60);
    const closings = await callApi("/closing-days?start=" + isoDate(0) + "&end=" + lastDay);

    if (loadNumber !== catalogueLoadNumber) {
      return; // une autre date a été choisie entre-temps
    }
    const closing = closings.find((day) => day.date === date);
    selectedClosing = closing || null;
    showProducts(products, closing);
    showMenus(menus, closing);
    showClosings(closings, closing);
    showMessage("catalogue-message", "");
  } catch (error) {
    if (loadNumber !== catalogueLoadNumber) {
      return;
    }
    clearCatalogue();
    showMessage("catalogue-message", error.message);
    document.getElementById("retry-button").hidden = false;
  }
}

// Vide les tableaux : on n'affiche jamais les menus ou la fermeture d'une autre date.
function clearCatalogue() {
  selectedClosing = null;
  document.querySelector("#products-table tbody").replaceChildren();
  document.querySelector("#menus-table tbody").replaceChildren();
  showMessage("closing-message", "");
}

function showProducts(products, closing) {
  const tbody = document.querySelector("#products-table tbody");
  tbody.replaceChildren();
  if (products.length === 0) {
    tbody.append(makeEmptyRow(4, "Aucun produit disponible pour le moment."));
  }
  for (const product of products) {
    const row = document.createElement("tr");
    row.append(
      makeNameCell(product.name, product.description),
      makeCell(formatPrice(product.price_cents)),
      makeCell(product.stock),
      makeQuantityCell("product", product, product.stock, closing),
    );
    tbody.append(row);
  }
}

function showMenus(menus, closing) {
  const tbody = document.querySelector("#menus-table tbody");
  tbody.replaceChildren();
  if (closing) {
    tbody.append(makeEmptyRow(4, "Aucun menu : la cantine est fermée ce jour-là."));
  } else if (menus.length === 0) {
    tbody.append(makeEmptyRow(4, "Aucun menu servi ce jour-là."));
  }
  for (const menu of menus) {
    const productNames = menu.products.map((product) => product.name).join(", ");
    const row = document.createElement("tr");
    row.append(
      makeNameCell(menu.name, menu.description),
      makeCell(productNames),
      makeCell(formatPrice(menu.price_cents)),
      makeQuantityCell("menu", menu, null, closing),
    );
    tbody.append(row);
  }
}

function showClosings(closings, closing) {
  if (closing) {
    showMessage("closing-message", "Cantine fermée le " + formatDate(closing.date) + closingReason(closing) + ".");
  } else {
    showMessage("closing-message", "");
  }

  const list = document.getElementById("closing-list");
  list.replaceChildren();
  if (closings.length === 0) {
    list.append(makeListItem("Aucune fermeture prévue."));
  }
  for (const day of closings) {
    list.append(makeListItem(formatDate(day.date) + closingReason(day)));
  }
}

function closingReason(day) {
  return day.reason ? " (" + day.reason + ")" : "";
}

function makeNameCell(name, description) {
  const cell = makeCell(name);
  if (description) {
    cell.append(document.createElement("br"));
    const small = document.createElement("small");
    small.textContent = description;
    cell.append(small);
  }
  return cell;
}

// Champ « Quantité » : ses attributs data-* servent ensuite à construire la commande.
function makeQuantityCell(kind, item, max, closing) {
  const input = document.createElement("input");
  input.type = "number";
  input.min = "0";
  if (max !== null) {
    input.max = String(max);
  }
  input.value = "0";
  input.className = "quantity";
  input.dataset.kind = kind;
  input.dataset.id = item.id;
  input.dataset.name = item.name;
  input.dataset.price = item.price_cents;
  input.disabled = Boolean(closing);
  input.setAttribute("aria-label", "Quantité : " + item.name);
  const cell = document.createElement("td");
  cell.append(input);
  return cell;
}

function makeEmptyRow(columns, text) {
  const row = document.createElement("tr");
  const cell = makeCell(text);
  cell.colSpan = columns;
  row.append(cell);
  return row;
}

function makeListItem(text) {
  const item = document.createElement("li");
  item.textContent = text;
  return item;
}
