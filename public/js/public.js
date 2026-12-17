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
  let compteurEtapes = 0;

  /* Messages de chargement : jamais le nom des sources — simple
     compteur d'étapes (« Étape 3 sur 12… »). Le décompte exact
     dépend de la course (fiches présentes ou non, corde, handicap) :
     le total est réévalué à chaque nouvelle étape et ne recule
     jamais. */
  const TOTAL_MIN = 9;
  let totalEstime = TOTAL_MIN;
  function etapePublique() {
    compteurEtapes++;
    totalEstime = Math.max(totalEstime, compteurEtapes);
    $("loader-text").textContent = `Étape ${compteurEtapes} sur ${totalEstime}…`;
  }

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

  /* Arrivée du Quinté+ (8 premiers, donnée réelle déjà chargée par le
     moteur — aucune requête supplémentaire, rien de reconstitué). */
  function echappe(txt) {
    const d = document.createElement("div");
    d.textContent = txt == null ? "" : String(txt);
    return d.innerHTML;
  }

  function classePlaceArrivee(place) {
    return place >= 1 && place <= 5 ? "place p" + place : "place";
  }

  function afficherArrivee(course) {
    const meta = $("arrivee-meta");
    const liste = $("arrivee-liste");
    const nd = $("arrivee-nd");
    liste.innerHTML = "";

    const arr = course && course.arriveeDerniere;
    if (arr && arr.arrivee && arr.arrivee.length) {
      const morceaux = [];
      if (arr.dateTexte) morceaux.push(arr.dateTexte);
      if (arr.nom) morceaux.push(arr.nom);
      if (arr.hippodrome) morceaux.push(arr.hippodrome);
      meta.textContent = morceaux.join(" — ") || "—";
      nd.hidden = true;
      for (const c of arr.arrivee) {
        const li = document.createElement("li");
        li.innerHTML = `<span class="${classePlaceArrivee(c.place)}">${c.place}${c.place === 1 ? "er" : "e"}</span>`
          + `<span class="arr-num">${c.numero}</span>`
          + `<span class="arr-nom">${echappe(c.nom)}</span>`;
        liste.appendChild(li);
      }
    } else {
      meta.textContent = "—";
      nd.hidden = false;
    }
  }

  /* Prochaine course : heure lue telle que publiée (sans conversion
     de fuseau), avec la date réelle de la course — repli sur le
     libellé du jour si la date est absente, jamais de date devinée. */
  function afficherProchaine(course) {
    const pro = course && course.prochaineCourse;
    $("prochaine-heure").textContent = pro && pro.heure ? pro.heure : "N/D";
    const bits = [];
    if (pro && pro.dateTexte) bits.push(pro.dateTexte);
    else if (pro && pro.jour) bits.push(pro.jour.charAt(0).toUpperCase() + pro.jour.slice(1));
    if (pro && pro.nom) bits.push(pro.nom);
    $("prochaine-nom").textContent = bits.length ? bits.join(" — ") : (pro ? "—" : "Indisponible");
  }

  async function actualiser() {
    if (chargementEnCours) return;
    chargementEnCours = true;

    const btn = $("btn-actualiser");
    btn.disabled = true;
    btn.classList.add("charge");
    compteurEtapes = 0;
    totalEstime = TOTAL_MIN;
    $("loader").hidden = false;

    try {
      const { course, partants } = await TM.Sources.actualiserTout(etapePublique);
      preparerCotesReference(course, partants);
      afficherSelection(partants);
      afficherArrivee(course);
      afficherProchaine(course);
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
