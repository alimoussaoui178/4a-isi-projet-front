// Petites fonctions utilisées par toutes les pages.

// 450 -> "4,50 €" (les prix de l'API sont des entiers en centimes).
// " " est une espace insécable : le prix ne se coupe pas en fin de ligne.
function formatPrice(cents) {
  return (cents / 100).toFixed(2).replace(".", ",") + " €";
}

// Saisie admin en euros -> centimes entiers : "4,50" ou "4.5" -> 450.
// Renvoie null si la saisie n'est pas un montant positif ou nul.
function eurosToCents(text) {
  const euros = Number(String(text).trim().replace(",", "."));
  if (String(text).trim() === "" || !Number.isFinite(euros) || euros < 0) {
    return null;
  }
  return Math.round(euros * 100);
}

// 450 -> "4.50" : valeur de départ d'un champ <input type="number"> en euros
function centsToEuros(cents) {
  return (cents / 100).toFixed(2);
}

// Date du jour + n jours, au format YYYY-MM-DD (heure locale du navigateur)
function isoDate(daysFromToday) {
  const day = new Date();
  day.setDate(day.getDate() + daysFromToday);
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(day.getDate()).padStart(2, "0");
  return day.getFullYear() + "-" + month + "-" + dayOfMonth;
}

// "2026-12-01" -> "mardi 1 décembre 2026"
function formatDate(iso) {
  const day = new Date(iso + "T12:00:00");
  return day.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// Convention de l'équipe (back, base) : 0 = lundi ... 6 = dimanche.
// JavaScript utilise getDay() avec 0 = dimanche : on ne s'en sert pas directement.
const WEEKDAY_NAMES = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

function weekdayList(weekdays) {
  if (weekdays.length === 7) {
    return "tous les jours";
  }
  return weekdays.map((number) => WEEKDAY_NAMES[number]).join(", ");
}

// Crée une cellule de tableau avec du texte
function makeCell(text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  return cell;
}

// Affiche un message dans un paragraphe (vide = message effacé)
function showMessage(elementId, text) {
  document.getElementById(elementId).textContent = text;
}
