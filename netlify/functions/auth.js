/* TURFMETRICS PRO — fonction d'authentification administrateur
   (Netlify Functions).

   POST { "motDePasse": "…" } :
     - le mot de passe est comparé CÔTÉ SERVEUR à la variable
       d'environnement ADMIN_MDP (configurée dans l'interface
       Netlify — jamais présente dans le JavaScript du navigateur) ;
     - en cas de succès : cookie de session signé (HttpOnly), puis
       l'espace administrateur s'ouvre normalement ;
     - en cas d'échec : 401, aucune information sur la cause.

   GET ?deconnexion=1 : efface le cookie et renvoie vers l'accueil.

   Si ADMIN_MDP n'est pas configurée : 503 — l'accès est refusé
   (jamais de contournement par défaut). */

const jeton = require("./jeton");

const ENTETES_JSON = { "Content-Type": "application/json; charset=utf-8" };

exports.handler = async (event) => {
  // Déconnexion : effacement du cookie puis retour à l'accueil.
  if (event.httpMethod === "GET" && event.queryStringParameters && event.queryStringParameters.deconnexion) {
    return {
      statusCode: 302,
      headers: { "Location": "/", "Set-Cookie": jeton.cookieDeconnexion() },
      body: ""
    };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: ENTETES_JSON, body: JSON.stringify({ erreur: "Méthode non autorisée" }) };
  }

  if (!jeton.secret()) {
    return { statusCode: 503, headers: ENTETES_JSON, body: JSON.stringify({ erreur: "Accès administrateur non configuré" }) };
  }

  let corps = {};
  try { corps = JSON.parse(event.body || "{}"); } catch { /* corps illisible */ }
  const proposition = typeof corps.motDePasse === "string" ? corps.motDePasse : "";

  if (!proposition || proposition !== jeton.secret()) {
    return { statusCode: 401, headers: ENTETES_JSON, body: JSON.stringify({ erreur: "Mot de passe incorrect" }) };
  }

  return {
    statusCode: 200,
    headers: { ...ENTETES_JSON, "Set-Cookie": jeton.cookieConnexion(jeton.creerJeton()) },
    body: JSON.stringify({ ok: true })
  };
};
