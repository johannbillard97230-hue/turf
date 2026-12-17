/* ============================================================
   TURFMETRICS PRO — public.js
   Espace PUBLIC : affiche uniquement la sélection des
   8 chevaux + le bouton « Rafraîchir ».
   Les mêmes sources, le même moteur et le même pronostic
   (TM.Pronostic) que l'espace administrateur — aucune valeur
   n'est fabriquée ni modifiée. Aucun détail technique n'est
   affiché au visiteur.
   ============================================================ */

window.TM = window.TM || {};

TM.Public = (() => {
  "use strict";

  const $ = id => document.getElementById(id);
  let chargementEnCours = false;

  /* Cote de référence (« cote du matin ») : même enregistrement figé
     que dans l'espace admin (TM.CotesRef — écriture unique, jamais
     d'écrasement par une actualisation). Nécessaire au calcul des
     variations utilisées par le pronostic. */
  function preparerCotesReference(course, partants) {
    const dateIso = course && TM.Sources.isoDepuisDateTexte(course.dateTexte) || null;
    if (dateIso && window.TM && TM.CotesRef) {
      TM.CotesRef.purger(dateIso);
      for (const p of partants) {
        p.cotePremiere = p.cotePremiere != null ? p.cotePremiere : null;
        if (p.cotePremiere != null) {
          TM.CotesRef.enregistrer(dateIso, course, p.numero, p.cotePremiere, p.heurePremiere || null, p.nom);
        }
        const ref = TM.CotesRef.lire(dateIso, course, p.numero);
        p.coteReference = ref ? ref.cote : null;
        p.heureReference = ref ? ref.heure : null;
      }
    } else {
      for (const p of partants) { p.coteReference = null; p.heureReference = null; }
    }
  }

  function afficherSelection(partants) {
    const liste = $("selection-liste");
    const vide = $("selection-vide");
    const indispo = $("selection-indispo");
    const compteur = $("compteur");
    liste.innerHTML = "";

    if (!partants.length) {
      compteur.textContent = `0/${TM.Pronostic.MAX_SELECTION}`;
      vide.hidden = true;
      indispo.hidden = false;
      return;
    }
    indispo.hidden = true;

    const pronostic = TM.Pronostic.calculer(TM.Classement.trier(partants));
    const parNum = new Map(partants.map(p => [p.numero, p]));
    for (const num of pronostic) {
      const p = parNum.get(num);
      const li = document.createElement("li");
      li.className = "jeton";
      const numEl = document.createElement("span");
      numEl.className = "jeton-num";
      numEl.textContent = num;
      const nomEl = document.createElement("span");
      nomEl.className = "jeton-nom";
      nomEl.textContent = p ? p.nom : "—";
      li.append(numEl, nomEl);
      liste.appendChild(li);
    }
    compteur.textContent = `${pronostic.length}/${TM.Pronostic.MAX_SELECTION}`;
    compteur.classList.toggle("plein", pronostic.length === TM.Pronostic.MAX_SELECTION);
    vide.hidden = pronostic.length > 0;
  }

  async function actualiser() {
    if (chargementEnCours) return;
    chargementEnCours = true;

    const btn = $("btn-actualiser");
    btn.disabled = true;
    btn.classList.add("charge");
    $("loader").hidden = false;
    const etape = txt => { $("loader-text").textContent = txt; };

    try {
      const { course, partants } = await TM.Sources.actualiserTout(etape);
      preparerCotesReference(course, partants);
      afficherSelection(partants);
    } catch {
      $("selection-indispo").hidden = false;
      $("selection-vide").hidden = true;
    } finally {
      $("loader").hidden = true;
      btn.disabled = false;
      btn.classList.remove("charge");
      chargementEnCours = false;
    }
  }

  function init() {
    $("btn-actualiser").addEventListener("click", actualiser);
    actualiser(); // chargement immédiat à l'ouverture
  }

  document.addEventListener("DOMContentLoaded", init);
  return { actualiser };
})();
