// Appels à l'API FastAPI.
// Toutes les URL sont relatives (/api/...) : le front est servi par FastAPI,
// sur la même origine que l'API, en local comme sur le Raspberry Pi.

const TOKEN_KEY = "poleatheck_token";

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function saveToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

function forgetToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

// Envoie une requête et renvoie le JSON de la réponse.
// En cas d'erreur, lance une Error avec un message en français et le code HTTP.
async function callApi(path, method = "GET", body = null) {
  const options = { method: method, headers: {} };
  const token = getToken();
  if (token) {
    options.headers["Authorization"] = "Bearer " + token;
  }
  if (body !== null) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch("/api" + path, options);
  } catch (networkError) {
    throw makeError("Le serveur ne répond pas. Vérifiez qu'il est lancé, puis réessayez.", 0);
  }

  // 204 = pas de contenu : il n'y a pas de JSON à lire.
  if (response.status === 204) {
    return null;
  }

  const data = await readJson(response);
  if (!response.ok) {
    throw makeError(errorMessage(response.status, data), response.status);
  }
  return data;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch (error) {
    return null;
  }
}

function makeError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// FastAPI renvoie {"detail": "message"}, ou une liste d'erreurs en 422.
function errorMessage(status, data) {
  const detail = data ? data.detail : null;
  if (Array.isArray(detail)) {
    return "Données refusées : " + detail.map(describeFieldError).join(" ; ");
  }
  if (typeof detail === "string") {
    return detail;
  }
  if (status === 404) {
    return "API introuvable : la page n'est pas servie par FastAPI.";
  }
  return "Erreur du serveur (code " + status + ").";
}

// Une erreur 422 de FastAPI : {"loc": ["body", "username"], "msg": "...", "type": "...", "ctx": {...}}
function describeFieldError(fieldError) {
  const field = fieldError.loc ? fieldError.loc[fieldError.loc.length - 1] : "?";
  const ctx = fieldError.ctx || {};
  const messages = {
    missing: "champ obligatoire",
    string_too_short: "au moins " + ctx.min_length + " caractères",
    string_too_long: "au plus " + ctx.max_length + " caractères",
    greater_than_equal: "doit être supérieur ou égal à " + ctx.ge,
    too_short: "au moins " + ctx.min_length + " élément(s)",
    int_parsing: "nombre entier attendu",
    int_type: "nombre entier attendu",
    date_from_datetime_parsing: "date attendue au format AAAA-MM-JJ",
    date_parsing: "date attendue au format AAAA-MM-JJ",
  };
  return field + " : " + (messages[fieldError.type] || fieldError.msg);
}
