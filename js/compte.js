// Compte utilisateur : inscription, connexion, déconnexion, mot de passe.
// Le token reçu au login est gardé dans sessionStorage (voir api.js).

// Utilisateur connecté (objet User de l'API), ou null pour un visiteur
let currentUser = null;

async function startAccount() {
  document.getElementById("login-form").addEventListener("submit", login);
  document.getElementById("register-form").addEventListener("submit", register);
  document.getElementById("password-form").addEventListener("submit", changePassword);
  document.getElementById("logout-button").addEventListener("click", logout);

  // Un token est déjà là (page rechargée) : on demande au serveur qui est connecté.
  if (getToken()) {
    try {
      currentUser = await callApi("/users/me");
    } catch (error) {
      forgetToken();
      showResult("login-message", "Session expirée. Reconnectez-vous.", true);
    }
  }
  showAccount();
}

async function login(event) {
  event.preventDefault(); // pas de rechargement de la page
  const form = event.target;
  const button = form.querySelector("button");
  button.disabled = true;
  showResult("login-message", "Connexion…", false);
  try {
    const data = await callApi("/auth/login", "POST", {
      username: form.username.value,
      password: form.password.value,
    });
    saveToken(data.access_token);
    currentUser = data.user;
    form.reset();
    showResult("login-message", "", false);
    showMessage("new-password", ""); // le mot de passe généré n'est plus affiché
    showAccount();
  } catch (error) {
    showResult("login-message", loginErrorMessage(error), true);
  } finally {
    button.disabled = false;
  }
}

function loginErrorMessage(error) {
  if (error.status === 401) {
    return "Nom d'utilisateur ou mot de passe incorrect.";
  }
  if (error.status === 403) {
    return "Ce compte est bloqué. Contactez un administrateur.";
  }
  return error.message;
}

async function register(event) {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector("button");
  button.disabled = true;
  showResult("register-message", "Création du compte…", false);
  try {
    const result = await callApi("/auth/register", "POST", {
      username: form.username.value,
    });
    form.reset();
    showResult("register-message", "", false);
    showGeneratedPassword(result);
  } catch (error) {
    showResult("register-message", error.message, true);
  } finally {
    button.disabled = false;
  }
}

// Le back génère le mot de passe et ne le renvoie qu'une seule fois.
function showGeneratedPassword(result) {
  const paragraph = document.getElementById("new-password");
  paragraph.textContent = "Compte « " + result.username + " » créé. Votre mot de passe : ";
  const code = document.createElement("code");
  code.textContent = result.password;
  paragraph.append(code, ". Notez-le maintenant : il ne sera plus affiché.");
  document.getElementById("login-form").username.value = result.username;
}

function logout() {
  forgetToken();
  currentUser = null;
  showAccount();
}

async function changePassword(event) {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    await callApi("/users/me/password", "PATCH", {
      old_password: form.old_password.value,
      new_password: form.new_password.value,
    });
    form.reset();
    showResult("password-message", "Mot de passe modifié.", false);
  } catch (error) {
    const message = error.status === 401 ? "Mot de passe actuel incorrect." : error.message;
    showResult("password-message", message, true);
  } finally {
    button.disabled = false;
  }
}

// Affiche ou masque les blocs selon le rôle : data-role="visitor", "user" ou "admin".
function showAccount() {
  for (const element of document.querySelectorAll("[data-role]")) {
    element.hidden = !canSee(element.dataset.role);
  }
  if (currentUser) {
    const role = currentUser.role === "admin" ? "administrateur" : "utilisateur";
    showMessage("user-name", currentUser.username + " (" + role + ")");
    loadMyOrders();
    loadAdminScreens(); // ne fait rien si l'utilisateur n'est pas admin
  } else {
    clearMyOrders();
  }
  if (!canSee("admin")) {
    clearAdmin();
  }
}

function canSee(role) {
  if (role === "visitor") {
    return currentUser === null;
  }
  if (role === "user") {
    return currentUser !== null;
  }
  return currentUser !== null && currentUser.role === "admin";
}

// À appeler quand une route protégée répond :
// - 401 : le token n'est plus valable ;
// - 403 « Compte bloqué » : un admin a bloqué ce compte pendant qu'il était connecté.
function handleExpiredSession(error) {
  if (error.status === 401) {
    logout();
    showResult("login-message", "Session expirée. Reconnectez-vous.", true);
  } else if (error.status === 403 && error.message === "Compte bloqué") {
    logout();
    showResult("login-message", "Ce compte est bloqué. Contactez un administrateur.", true);
  }
}

// Message de résultat : rouge si erreur, vert sinon
function showResult(elementId, text, isError) {
  const element = document.getElementById(elementId);
  element.textContent = text;
  element.className = isError ? "error" : "success";
}
