/* TURFMETRICS PRO — garde de l'espace administrateur (Netlify
   Functions).

   Sert les pages de l'espace administrateur UNIQUEMENT si le
   visiteur présente un cookie de session valide (délivré par la
   fonction auth après vérification du mot de passe côté serveur).
   Sans cookie valide : redirection vers la page de connexion —
   le HTML de l'espace admin n'est jamais renvoyé.

   Les fichiers servis vivent dans /prive (hors du répertoire
   publié) : ils ne sont accessibles que par cette fonction. */

const fs = require("fs");
const path = require("path");
const jeton = require("./jeton");

const FICHIERS = {
  "": { nom: "admin.html", type: "text/html; charset=utf-8" },
  "index.html": { nom: "admin.html", type: "text/html; charset=utf-8" },
  "admin-app.js": { nom: "admin-app.js", type: "text/javascript; charset=utf-8" }
};

let basePrive = null;
function resoudreBasePrive() {
  if (basePrive) return basePrive;
  const candidats = [
    path.join(__dirname, "..", "..", "prive"), // exécution locale / tests
    path.join(process.cwd(), "prive"),          // bundle Netlify (/var/task)
    path.join(__dirname, "prive")               // bundle aplatie
  ];
  for (const c of candidats) {
    if (fs.existsSync(path.join(c, "admin.html"))) { basePrive = c; return c; }
  }
  throw new Error("fichiers de l'espace administrateur introuvables");
}

function redirectionConnexion() {
  return { statusCode: 302, headers: { "Location": "/connexion.html" }, body: "" };
}

exports.handler = async (event) => {
  if (event.httpMethod !== "GET" && event.httpMethod !== "HEAD") {
    return { statusCode: 405, body: "Méthode non autorisée" };
  }

  if (!jeton.jetonValide(jeton.jetonDepuisRequete(event))) {
    return redirectionConnexion();
  }

  // Segment demandé après « /admin » (fonction appelée directement ou
  // via la redirection /admin/* de netlify.toml).
  let segment = event.path || "";
  segment = segment
    .replace(/^\/\.netlify\/functions\/admin/, "")
    .replace(/^\/admin/, "")
    .replace(/^\//, "")
    .replace(/\/$/, "");
  if (segment.includes("..")) return redirectionConnexion();

  const cible = FICHIERS[segment];
  if (!cible) return redirectionConnexion();

  try {
    const contenu = fs.readFileSync(path.join(resoudreBasePrive(), cible.nom));
    return {
      statusCode: 200,
      headers: { "Content-Type": cible.type, "Cache-Control": "no-store" },
      body: contenu.toString("base64"),
      isBase64Encoded: true
    };
  } catch (e) {
    return { statusCode: 500, body: "Erreur de lecture : " + e.message };
  }
};
