// Administration des menus (admin seulement) :
//   GET /api/menus                         -> tous les menus
//   POST /api/menus                        -> {name, description, price_cents, product_ids, availability}
//   PATCH /api/menus/{id}/availability     -> {start_date, end_date, weekdays}
//   DELETE /api/menus/{id}                 -> 204, ou 409 si le menu a déjà été commandé
// Le back ne permet pas de modifier le nom, le prix ou les produits d'un menu :
// pour cela, on en crée un nouveau.

// Menus affichés, par numéro : sert à pré-remplir le formulaire « Disponibilité »
let adminMenus = {};

function startAdminMenus() {
  document.getElementById("menu-form").addEventListener("submit", createMenu);
  document.getElementById("availability-form").addEventListener("submit", saveAvailability);
  document.getElementById("availability-menu").addEventListener("change", fillAvailabilityForm);
  document.getElementById("menus-refresh").addEventListener("click", loadAdminMenus);
}

async function loadAdminMenus() {
  if (!isAdmin()) {
    return;
  }
  showResult("menus-message", "Chargement…", false);
  try {
    const menus = await callApi("/menus");
    const products = await callApi("/products");
    adminMenus = {};
    for (const menu of menus) {
      adminMenus[menu.id] = menu;
    }
    showAdminMenus(menus);
    showMenuChoices(menus);
    showProductChoices(products);
    showMessage("menus-message", "");
  } catch (error) {
    handleExpiredSession(error);
    showResult("menus-message", adminErrorMessage(error), true);
  }
}

function showAdminMenus(menus) {
  const tbody = document.querySelector("#admin-menus-table tbody");
  tbody.replaceChildren();
  if (menus.length === 0) {
    tbody.append(makeEmptyRow(5, "Aucun menu."));
  }
  for (const menu of menus) {
    const row = document.createElement("tr");
    row.append(
      makeNameCell(menu.name, menu.description),
      makeCell(menu.products.map((product) => product.name).join(", ")),
      makeCell(formatPrice(menu.price_cents)),
      makeCell(describeAvailability(menu.availability)),
      makeCellWith(makeButton("Supprimer", () => deleteMenu(menu))),
    );
    tbody.append(row);
  }
}

// {start_date: null, end_date: null, weekdays: [0, 1]} -> "lundi, mardi (toute l'année)"
function describeAvailability(availability) {
  const days = availability.weekdays.length === 0 ? "aucun jour" : weekdayList(availability.weekdays);
  if (!availability.start_date && !availability.end_date) {
    return days + " (toute l'année)";
  }
  const start = availability.start_date ? "du " + availability.start_date : "";
  const end = availability.end_date ? " au " + availability.end_date : "";
  return days + " (" + (start + end).trim() + ")";
}

// Liste déroulante du formulaire « Disponibilité »
function showMenuChoices(menus) {
  const select = document.getElementById("availability-menu");
  const chosen = select.value;
  select.replaceChildren(new Option("— Choisir un menu —", ""));
  for (const menu of menus) {
    select.append(new Option(menu.name, menu.id));
  }
  select.value = adminMenus[chosen] ? chosen : "";
  fillAvailabilityForm();
}

// Cases à cocher « Produits du menu » du formulaire de création
function showProductChoices(products) {
  const list = document.getElementById("menu-products");
  list.replaceChildren();
  for (const product of products) {
    const id = "menu-product-" + product.id;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = id;
    checkbox.name = "product_ids";
    checkbox.value = product.id;
    const label = document.createElement("label");
    label.htmlFor = id;
    label.className = "inline";
    label.textContent = product.name + (product.is_available ? "" : " (indisponible)");
    const line = document.createElement("li");
    line.append(checkbox, " ", label);
    list.append(line);
  }
}

// Lit les jours cochés (0 = lundi ... 6 = dimanche) et les dates d'un formulaire
function readAvailability(form) {
  const weekdays = [];
  for (const checkbox of form.querySelectorAll("input[name=weekdays]:checked")) {
    weekdays.push(Number(checkbox.value));
  }
  return {
    start_date: form.start_date.value || null,
    end_date: form.end_date.value || null,
    weekdays: weekdays,
  };
}

function checkAvailability(availability) {
  if (availability.weekdays.length === 0) {
    return "Cochez au moins un jour de la semaine.";
  }
  if (availability.start_date && availability.end_date && availability.end_date < availability.start_date) {
    return "La date de fin doit être après la date de début.";
  }
  return "";
}

async function createMenu(event) {
  event.preventDefault();
  const form = event.target;
  const productIds = [];
  for (const checkbox of form.querySelectorAll("input[name=product_ids]:checked")) {
    productIds.push(Number(checkbox.value));
  }
  const body = {
    name: form.name.value.trim(),
    description: form.description.value.trim() || null,
    price_cents: eurosToCents(form.price.value),
    product_ids: productIds,
    availability: readAvailability(form),
  };
  const problem = checkMenuValues(body);
  if (problem) {
    showResult("menu-form-message", problem, true);
    return;
  }

  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const menu = await callApi("/menus", "POST", body);
    form.reset();
    showResult("menu-form-message", "Menu « " + menu.name + " » créé (n°" + menu.id + ").", false);
    await loadAdminMenus();
    await loadCatalogue();
  } catch (error) {
    handleExpiredSession(error);
    showResult("menu-form-message", adminErrorMessage(error), true);
  } finally {
    button.disabled = false;
  }
}

function checkMenuValues(body) {
  if (body.name === "") {
    return "Le nom est obligatoire.";
  }
  if (body.price_cents === null) {
    return "Prix invalide : indiquez un montant en euros, par exemple 5,00.";
  }
  if (body.product_ids.length === 0) {
    return "Cochez au moins un produit.";
  }
  return checkAvailability(body.availability);
}

// Quand on choisit un menu, le formulaire reprend ses jours et ses dates actuels
function fillAvailabilityForm() {
  const form = document.getElementById("availability-form");
  const menu = adminMenus[form.menu.value];
  const availability = menu ? menu.availability : { start_date: null, end_date: null, weekdays: [] };
  for (const checkbox of form.querySelectorAll("input[name=weekdays]")) {
    checkbox.checked = availability.weekdays.includes(Number(checkbox.value));
  }
  form.start_date.value = availability.start_date || "";
  form.end_date.value = availability.end_date || "";
  form.querySelector("button").disabled = !menu;
}

async function saveAvailability(event) {
  event.preventDefault();
  const form = event.target;
  const menu = adminMenus[form.menu.value];
  const availability = readAvailability(form);
  const problem = checkAvailability(availability);
  if (problem) {
    showResult("availability-message", problem, true);
    return;
  }
  try {
    await callApi("/menus/" + menu.id + "/availability", "PATCH", availability);
    await loadAdminMenus();
    await loadCatalogue(); // les menus du jour choisi peuvent changer
    showResult("availability-message", "Disponibilité de « " + menu.name + " » enregistrée.", false);
  } catch (error) {
    handleExpiredSession(error);
    showResult("availability-message", adminErrorMessage(error), true);
  }
}

async function deleteMenu(menu) {
  if (!confirm("Supprimer définitivement le menu « " + menu.name + " » ?")) {
    return;
  }
  try {
    await callApi("/menus/" + menu.id, "DELETE"); // 204 : pas de contenu
    await loadAdminMenus();
    await loadCatalogue();
    showResult("menus-message", "Menu « " + menu.name + " » supprimé.", false);
  } catch (error) {
    handleExpiredSession(error);
    showResult("menus-message", menuErrorMessage(error, menu), true);
  }
}

// 409 : le menu est déjà dans une commande, la base refuse de le supprimer
function menuErrorMessage(error, menu) {
  if (error.status === 409) {
    return "« " + menu.name + " » a déjà été commandé : il ne peut pas être supprimé. " +
      "Pour ne plus le servir, changez ses jours ou mettez une date de fin.";
  }
  return adminErrorMessage(error);
}

function clearAdminMenus() {
  document.querySelector("#admin-menus-table tbody").replaceChildren();
  document.getElementById("menu-products").replaceChildren();
  showMessage("menus-message", "");
  showMessage("menu-form-message", "");
  showMessage("availability-message", "");
  adminMenus = {};
}
