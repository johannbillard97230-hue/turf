/* TURFMETRICS PRO — jeton d'accès administrateur (partagé entre
   les fonctions auth et admin).
   Principe : après vérification du mot de passe (variable
   d'environnement ADMIN_MDP, jamais exposée au navigateur), un
   jeton signé HMAC-SHA256 est posé en cookie HttpOnly. La
   vérification recalcule la signature côté serveur à chaque
   requête — un jeton falsifié ou expiré est refusé.
   Aucune base de données, aucune conservation : la validité est
   entièrement portée par la signature. */

const crypto = require("crypto");

const NOM_COOKIE = "tm_admin";
const DUREE_MS = 12 * 3600 * 1000; // 12 h

function secret() {
  return process.env.ADMIN_MDP || null;
}

function signature(payload, cle) {
  return crypto.createHmac("sha256", cle).update(payload).digest("hex");
}

/* Jeton = "<expiration>.<signature hex>" — l'expiration est incluse
   dans le signé, impossible à modifier sans invalider la signature. */
function creerJeton(maintenant = Date.now()) {
  const cle = secret();
  if (!cle) return null;
  const expiration = String(maintenant + DUREE_MS);
  return expiration + "." + signature("tm-admin." + expiration, cle);
}

function jetonValide(jeton, maintenant = Date.now()) {
  const cle = secret();
  if (!cle || typeof jeton !== "string") return false;
  const i = jeton.indexOf(".");
  if (i <= 0) return false;
  const expiration = jeton.slice(0, i);
  const signe = jeton.slice(i + 1);
  if (!/^\d+$/.test(expiration) || !/^[0-9a-f]{64}$/.test(signe)) return false;
  const attendu = Buffer.from(signature("tm-admin." + expiration, cle), "hex");
  const recu = Buffer.from(signe, "hex");
  if (attendu.length !== recu.length || !crypto.timingSafeEqual(attendu, recu)) return false;
  return Number(expiration) > maintenant;
}

function lireCookie(enTeteCookie, nom) {
  if (!enTeteCookie) return null;
  for (const morceau of enTeteCookie.split(";")) {
    const [n, ...v] = morceau.trim().split("=");
    if (n === nom) return v.join("=");
  }
  return null;
}

function cookieConnexion(jeton) {
  return `${NOM_COOKIE}=${jeton}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${DUREE_MS / 1000}`;
}

function cookieDeconnexion() {
  return `${NOM_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

function jetonDepuisRequete(event) {
  const entetes = event.headers || {};
  const brut = entetes.cookie || entetes.Cookie || "";
  return lireCookie(brut, NOM_COOKIE);
}

module.exports = { creerJeton, jetonValide, jetonDepuisRequete, cookieConnexion, cookieDeconnexion, secret };
