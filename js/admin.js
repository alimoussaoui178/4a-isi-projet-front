// Administration des produits : visible seulement si currentUser.role === "admin".
// Routes réservées à l'admin (un user simple reçoit 403) :
//   POST /api/products, PATCH /api/products/{id}, DELETE /api/products/{id}
// GET /api/products (sans ?available) renvoie tous les produits, même indisponibles.

function startAdmin() {
  document.getElementById("product-form").addEventListener("submit", createProduct);
  document.getElementById("admin-refresh").addEventListener("click", loadAdminProducts);
  document.getElementById("users-refresh").addEventListener("click", loadAdminUsers);
}

// Appelée à la connexion : charge tous les tableaux d'administration (rien pour un user simple)
async function loadAdminScreens() {
  loadAdminProducts();
  loadAdminMenus();
  loadAdminClosings();
  await loadAdminUsers(); // d'abord les noms des comptes, affichés dans les commandes
  loadDayOrders();
}

async function loadAdminProducts() {
  if (!isAdmin()) {
    return;
  }
  showMessage("admin-message", "Chargement…");
  try {
    const products = await callApi("/products");
    showAdminProducts(products);
    showMessage("admin-message", "");
  } catch (error) {
    showAdminError(error);
  }
}

function isAdmin() {
  return currentUser !== null && currentUser.role === "admin";
}

function showAdminProducts(products) {
  const tbody = document.querySelector("#admin-products-table tbody");
  tbody.replaceChildren();
  if (products.length === 0) {
    tbody.append(makeEmptyRow(5, "Aucun produit."));
  }
  for (const product of products) {
    tbody.append(makeAdminRow(product));
  }
}

// Une ligne modifiable : les champs gardent la valeur actuelle, « Enregistrer » envoie les changements.
function makeAdminRow(product) {
  const row = document.createElement("tr");
  const name = makeInput("text", product.name, "Nom : " + product.name);
  const description = makeInput("text", product.description || "", "Description : " + product.name);
  const price = makeInput("number", centsToEuros(product.price_cents), "Prix en euros : " + product.name);
  price.step = "0.01";
  price.min = "0";
  price.className = "price";
  const stock = makeInput("number", product.stock, "Stock : " + product.name);
  stock.min = "0";
  stock.step = "1";
  stock.className = "quantity";
  const available = makeInput("checkbox", "", "Disponible : " + product.name);
  available.checked = product.is_available;

  const saveButton = makeButton("Enregistrer", () =>
    saveProduct(product, { name, description, price, stock, available }),
  );
  const deleteButton = makeButton("Supprimer", () => deleteProduct(product));

  row.append(
    makeCellWith(name, description),
    makeCellWith(price),
    makeCellWith(stock),
    makeCellWith(available),
    makeCellWith(saveButton, deleteButton),
  );
  return row;
}

// Ne garde que les champs modifiés, ex. {"stock": 15}
function changedFields(product, inputs) {
  const changes = {};
  const name = inputs.name.value.trim();
  const description = inputs.description.value.trim();
  const priceCents = eurosToCents(inputs.price.value);
  const stock = Number(inputs.stock.value);

  if (name !== product.name) changes.name = name;
  if (description !== (product.description || "")) changes.description = description === "" ? null : description;
  if (priceCents !== product.price_cents) changes.price_cents = priceCents;
  if (stock !== product.stock) changes.stock = stock;
  if (inputs.available.checked !== product.is_available) changes.is_available = inputs.available.checked;
  return changes;
}

function checkProductValues(name, priceCents, stock) {
  if (name === "") {
    return "Le nom est obligatoire.";
  }
  if (priceCents === null) {
    return "Prix invalide : indiquez un montant en euros, par exemple 4,50.";
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return "Stock invalide : nombre entier, 0 ou plus.";
  }
  return "";
}

async function saveProduct(product, inputs) {
  const problem = checkProductValues(
    inputs.name.value.trim(),
    eurosToCents(inputs.price.value),
    Number(inputs.stock.value),
  );
  if (problem) {
    showResult("admin-message", problem, true);
    return;
  }
  const changes = changedFields(product, inputs);
  if (Object.keys(changes).length === 0) {
    showResult("admin-message", "Aucune modification pour « " + product.name + " ».", false);
    return;
  }
  try {
    const updated = await callApi("/products/" + product.id, "PATCH", changes);
    await refreshAfterChange("Produit « " + updated.name + " » enregistré.");
  } catch (error) {
    showAdminError(error);
  }
}

async function deleteProduct(product) {
  if (!confirm("Supprimer définitivement « " + product.name + " » ?")) {
    return;
  }
  try {
    await callApi("/products/" + product.id, "DELETE"); // 204 : pas de contenu
    await refreshAfterChange("Produit « " + product.name + " » supprimé.");
  } catch (error) {
    if (error.status === 409) {
      await offerToHide(product);
    } else {
      showAdminError(error);
    }
  }
}

// 409 : le produit est déjà dans un menu ou une commande, la base refuse de le supprimer.
async function offerToHide(product) {
  const question =
    "« " + product.name + " » est utilisé dans un menu ou une commande : il ne peut pas être supprimé.\n" +
    "Le rendre indisponible à la place ?";
  if (!confirm(question)) {
    showResult("admin-message", "Suppression impossible : « " + product.name + " » est déjà utilisé.", true);
    return;
  }
  try {
    await callApi("/products/" + product.id, "PATCH", { is_available: false });
    await refreshAfterChange("« " + product.name + " » est maintenant indisponible.");
  } catch (error) {
    showAdminError(error);
  }
}

async function createProduct(event) {
  event.preventDefault();
  const form = event.target;
  const body = {
    name: form.name.value.trim(),
    description: form.description.value.trim() || null,
    price_cents: eurosToCents(form.price.value),
    stock: Number(form.stock.value),
    is_available: form.is_available.checked,
  };
  const problem = checkProductValues(body.name, body.price_cents, body.stock);
  if (problem) {
    showResult("product-form-message", problem, true);
    return;
  }

  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const product = await callApi("/products", "POST", body);
    form.reset();
    showResult("product-form-message", "Produit « " + product.name + " » créé (n°" + product.id + ").", false);
    await refreshAfterChange("");
  } catch (error) {
    handleExpiredSession(error);
    showResult("product-form-message", adminErrorMessage(error), true);
  } finally {
    button.disabled = false;
  }
}

// Le tableau admin et le catalogue public affichent les mêmes produits.
// Le message est affiché après le rechargement, qui efface « Chargement… ».
async function refreshAfterChange(message) {
  await loadAdminProducts();
  await loadAdminMenus(); // les menus affichent le nom de leurs produits
  await loadCatalogue();
  if (message) {
    showResult("admin-message", message, false);
  }
}

function showAdminError(error) {
  handleExpiredSession(error);
  showResult("admin-message", adminErrorMessage(error), true);
}

function adminErrorMessage(error) {
  if (error.status === 403) {
    return "Action réservée aux administrateurs.";
  }
  if (error.status === 404) {
    return "Produit introuvable : il a peut-être déjà été supprimé.";
  }
  return error.message;
}

// À la déconnexion : les tableaux admin sont vidés
function clearAdmin() {
  document.querySelector("#admin-products-table tbody").replaceChildren();
  showMessage("admin-message", "");
  showMessage("product-form-message", "");
  clearAdminUsers();
  clearDayOrders();
  clearAdminMenus();
  clearAdminClosings();
}

function makeInput(type, value, label) {
  const input = document.createElement("input");
  input.type = type;
  if (type !== "checkbox") {
    input.value = value;
  }
  input.setAttribute("aria-label", label);
  return input;
}

function makeButton(text, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", onClick);
  return button;
}

function makeCellWith(...elements) {
  const cell = document.createElement("td");
  cell.append(...elements);
  return cell;
}
