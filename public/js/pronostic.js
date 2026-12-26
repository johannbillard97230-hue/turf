/* ============================================================
   TURFMETRICS PRO — pronostic.js
   Calcul de la sélection des 8 chevaux (méthode propriétaire).
   Module partagé entre l'espace public et l'espace
   administrateur : la logique est strictement identique à
   l'existant, aucune valeur n'est fabriquée ni modifiée.
   ============================================================ */

window.TM = window.TM || {};

TM.Pronostic = (() => {
  "use strict";

  const MAX_SELECTION = 8;

  /* Le favori est le cheval dont la COTE ACTUELLE est la plus faible
     (donnée réelle issue des relevés PMU/Canalturf — les cotes ne
     servent JAMAIS à classer le tableau, uniquement à identifier le
     favori). Ex æquo : tous les chevaux à la cote minimale.
     Sans cotes publiées : aucun favori, rien n'est deviné. */
  function numerosFavoris(partants) {
    let min = null;
    for (const p of partants) {
      if (p.coteActuelle == null) continue;
      if (min === null || p.coteActuelle < min) min = p.coteActuelle;
    }
    if (min === null) return new Set();
    return new Set(partants.filter(p => p.coteActuelle === min).map(p => p.numero));
  }

  /* ---------- Pronostic automatique (8 chevaux) ----------
     Recalculé en entier à CHAQUE actualisation (bouton « Rafraîchir »
     et chargement initial) à partir des données réelles du moment :
       n°1        : le favori (plus faible cote actuelle — ex æquo par
                    dossard croissant) ;
       n°2 à n°4  : le meilleur profil combiné VALEUR + CITATIONS +
                    TAUX DE RÉUSSITE + MUSIQUE (somme de rangs, voir
                    ci-dessous) — la musique est le nombre de places
                    dans les 5 premiers sur les 3 dernières sorties
                    publiées ; un cheval non placé (« 0 ») deux fois
                    sur ces 3 sorties est EXCLU du bloc Fiables ;
       n°5 à n°8  : tous les chevaux encore non sélectionnés (aucun
                    filtre de cote), classés par le combiné citations
                    hautes + plus forte variation à la baisse depuis la
                    cote matin (somme de rangs citations + variation) —
                    n°5 = meilleur score, puis ordre décroissant.
     Unicité stricte : le favori n'est jamais repris, aucun doublon.
     Données absentes (valeur, citations, taux, variation) : jamais
     fabriquées — le cheval est relégué en queue du critère concerné. */

  // Variation depuis la cote matin (référence figée) — même formule
  // que l'affichage ; null si une des deux cotes manque.
  function variationCote(p) {
    const d = p.coteReference, a = p.coteActuelle;
    if (d == null || a == null || !(d > 0)) return null;
    return Math.round(((a - d) / d) * 1000) / 10;
  }

  /* Rangs de compétition (1 = meilleur, ex æquo partagent le rang)
     sur un critère ; ordre "desc" = le plus grand est le meilleur,
     "asc" = le plus petit (variation la plus négative en tête).
     Une valeur absente (null) reçoit le pire rang (nb + 1). */
  function rangsCritere(partants, lire, ordre) {
    const signe = ordre === "asc" ? 1 : -1;
    const tries = [...partants].sort((a, b) => {
      const va = lire(a), vb = lire(b);
      if (va == null && vb == null) return a.numero - b.numero;
      if (va == null) return 1;
      if (vb == null) return -1;
      return (signe * (va - vb)) || (a.numero - b.numero);
    });
    const rang = new Map();
    let precedent, rangCourant = 0, premier = true;
    tries.forEach((p, i) => {
      const v = lire(p);
      if (v == null) { rang.set(p.numero, tries.length + 1); return; }
      if (premier || v !== precedent) rangCourant = i + 1;
      rang.set(p.numero, rangCourant);
      precedent = v;
      premier = false;
    });
    return rang;
  }

  /* Classement combiné : somme des rangs de chaque critère (la plus
     petite est la meilleure) ; égalité départagée par dossard
     croissant — déterministe à données identiques. */
  function classementCombine(partants, criteres) {
    const sommes = new Map(partants.map(p => [p.numero, 0]));
    for (const c of criteres) {
      const r = rangsCritere(partants, c.lire, c.ordre);
      for (const p of partants) sommes.set(p.numero, sommes.get(p.numero) + r.get(p.numero));
    }
    return [...partants].sort((a, b) =>
      (sommes.get(a.numero) - sommes.get(b.numero)) || (a.numero - b.numero));
  }

  function tauxPourcent(p) {
    const t = TM.Classement.tauxReussite(p);
    return t ? t.pourcent : null;
  }

  /* Musique des 3 dernières sorties : jetons publiés de la fiche —
     les mêmes sorties que celles affichées dans le tableau
     (TM.Sources.sortiesFiche, déjà construites par le moteur).
     Renvoie les 3 libellés (« 4a », « 0p », « Da »…) ou null quand
     la fiche/musique est absente — rien n'est fabriqué. */
  function jetonsSorties3(p) {
    if (!p || !p.fiche) return null;
    const sorties = p.fiche.sortiesAffichees != null
      ? p.fiche.sortiesAffichees
      : (TM.Sources && TM.Sources.sortiesFiche ? TM.Sources.sortiesFiche(p.fiche).sorties : null);
    if (!sorties || !sorties.length) return null;
    return sorties.slice(0, 3).map(s => (s && s.place != null) ? String(s.place) : "");
  }

  /* Score musique : nombre de places dans les 5 premiers (0 à 3).
     Incident (D, T, A, R…) ou non placé : pas top-5. */
  function scoreMusique3(p) {
    const jetons = jetonsSorties3(p);
    if (!jetons) return null;
    let top5 = 0;
    for (const j of jetons) {
      const m = j.match(/^(\d+)/);
      if (m && parseInt(m[1], 10) >= 1 && parseInt(m[1], 10) <= 5) top5++;
    }
    return top5;
  }

  /* Exclusion des Fiables : un cheval non placé (« 0a », « 0p »…)
     DEUX FOIS dans ses 3 dernières sorties ne peut pas figurer dans
     le bloc n°2-4 — il reste candidat aux positions 5-8. Fiche ou
     musique absente : pas d'exclusion (aucune donnée ne le prouve,
     rien n'est présumé). */
  function excluFiables(p) {
    const jetons = jetonsSorties3(p);
    if (!jetons) return false;
    return jetons.filter(j => /^0/.test(j)).length >= 2;
  }

  /* Pronostic complet : liste ordonnée de dossards (position 1 =
     favori). Renvoie moins de 8 numéros seulement s'il y a moins de
     8 partants. */
  function calculer(partants) {
    const pronostic = [];
    const pris = new Set();
    const prendre = numero => {
      if (pronostic.length >= MAX_SELECTION || pris.has(numero)) return false;
      pris.add(numero);
      pronostic.push(numero);
      return true;
    };
    const restants = () => partants.filter(p => !pris.has(p.numero));

    // n°1 : favori (ex æquo éventuels par dossard croissant)
    const favoris = [...numerosFavoris(partants)].sort((a, b) => a - b);
    for (const num of favoris) prendre(num);

    // n°2 à n°4 (3 chevaux) : profil combiné valeur + citations +
    // taux + musique des 3 dernières sorties (top-5), parmi les chevaux
    // éligibles — un double non placé (« 0 » deux fois sur les 3
    // sorties) exclut du bloc Fiables sans exclure des positions 5-8.
    // Sans favori déterminable (cotes non publiées), le bloc monte à 4
    // pour viser malgré tout un pronostic de 8.
    const nbBloc1 = Math.max(0, MAX_SELECTION - favoris.length - 4);
    if (nbBloc1 > 0) {
      const eligibles = restants().filter(p => !excluFiables(p));
      const combines = classementCombine(eligibles, [
        { lire: p => p.valeur, ordre: "desc" },
        { lire: p => p.citations, ordre: "desc" },
        { lire: tauxPourcent, ordre: "desc" },
        { lire: scoreMusique3, ordre: "desc" }
      ]);
      for (const p of combines.slice(0, nbBloc1)) prendre(p.numero);
    }

    // n°5 à n°8 (4 chevaux) : tous les chevaux restants, sans condition
    // de cote — combiné citations hautes + plus forte variation à la
    // baisse depuis la cote matin ; n°5 = meilleur score, puis ordre
    // décroissant.
    const nbBloc2 = MAX_SELECTION - pronostic.length;
    if (nbBloc2 > 0) {
      const tries = classementCombine(restants(), [
        { lire: p => p.citations, ordre: "desc" },
        { lire: variationCote, ordre: "asc" }
      ]);
      for (const p of tries.slice(0, nbBloc2)) prendre(p.numero);
    }
    return pronostic;
  }

  return { calculer, numerosFavoris, variationCote, rangsCritere, classementCombine, scoreMusique3, excluFiables, MAX_SELECTION };
})();
