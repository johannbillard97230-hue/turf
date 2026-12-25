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

  /* Repères visuels du pronostic : n°1 = FAVORI (doré ★), n°2-4 =
     FIABLES (émeraude), n°5-8 = OUTSIDERS (turquoise). Les positions
     1 à 4 viennent du profil le plus solide (favori + profil combiné),
     les 4 suivantes de la seconde vague — l'étiquette guide
     l'utilisateur sans dévoiler la méthode. */
  const GROUPES = [
    { debut: 0, fin: 1, classe: "groupe-favori", etiquette: "★ Favori", clsEtiquette: "favori" },
    { debut: 1, fin: 4, classe: "groupe-fiable", etiquette: "Fiables", clsEtiquette: "fiable" },
    { debut: 4, fin: 8, classe: "groupe-outsider", etiquette: "Outsiders", clsEtiquette: "outsider" }
  ];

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
    pronostic.forEach((num, i) => {
      const g = GROUPES.find(x => i >= x.debut && i < x.fin);
      if (i === g.debut) {
        const et = document.createElement("li");
        et.className = "groupe-etiquette " + g.clsEtiquette;
        et.textContent = g.etiquette;
        liste.appendChild(et);
      }
      const p = parNum.get(num);
      const li = document.createElement("li");
      li.className = "jeton " + g.classe;
      if (g.classe === "groupe-favori") {
        const etoile = document.createElement("span");
        etoile.className = "jeton-etoile";
        etoile.textContent = "★";
        li.appendChild(etoile);
      }
      const numEl = document.createElement("span");
      numEl.className = "jeton-num";
      numEl.textContent = num;
      const nomEl = document.createElement("span");
      nomEl.className = "jeton-nom";
      nomEl.textContent = p ? p.nom : "—";
      li.append(numEl, nomEl);
      liste.appendChild(li);
    });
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

  /* Arrivée : volet rétractable. À chaque actualisation la carte
     s'ouvre, puis se replie d'elle-même après 5 secondes. Le bouton
     permet de la rouvrir ou de la refermer à tout moment — une action
     manuelle annule le repli automatique en cours. */
  const DELAI_REPLI_MS = 5000;
  let minuterieRepli = null;
  let arriveeOuverte = true;

  function majVoletArrivee() {
    const btn = $("btn-arrivee");
    btn.setAttribute("aria-expanded", String(arriveeOuverte));
    $("arrivee-corps").classList.toggle("replie", !arriveeOuverte);
    btn.querySelector(".btn-arrivee-txt").textContent = arriveeOuverte ? "Réduire" : "Afficher";
  }

  function annulerRepli() {
    if (minuterieRepli) { clearTimeout(minuterieRepli); minuterieRepli = null; }
  }

  function ouvrirArriveeAvecRepli() {
    annulerRepli();
    arriveeOuverte = true;
    majVoletArrivee();
    minuterieRepli = setTimeout(() => {
      minuterieRepli = null;
      arriveeOuverte = false;
      majVoletArrivee();
    }, DELAI_REPLI_MS);
  }

  function basculerArrivee() {
    annulerRepli();
    arriveeOuverte = !arriveeOuverte;
    majVoletArrivee();
  }

  /* Discipline : libellé lisible déduit de la valeur publiée par la
     source (« PLAT », « TROT ATTELE », « HAIES », « STEEPLE CHASE »…).
     Une valeur non reconnue est affichée telle que publiée — jamais
     inventée ; une absence s'affiche « N/D ». */
  const LIBELLES_DISCIPLINE = [
    [/steeple/i, "Steeple-chase"],
    [/cross/i, "Cross-country"],
    [/haie|hurdle|obstacle/i, "Haies"],
    [/mont/i, "Trot monté"],
    [/attel|trot/i, "Trot attelé"],
    [/plat|flat/i, "Plat"]
  ];
  function libelleDiscipline(disc) {
    if (!disc) return null;
    const t = String(disc).trim();
    if (!t) return null;
    for (const [re, lib] of LIBELLES_DISCIPLINE) if (re.test(t)) return lib;
    return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
  }

  /* Prochaine course : heure lue telle que publiée (sans conversion
     de fuseau), avec la date réelle de la course — repli sur le
     libellé du jour si la date est absente, jamais de date devinée. */
  function afficherProchaine(course) {
    const pro = course && course.prochaineCourse;
    $("prochaine-heure").textContent = pro && pro.heure ? pro.heure : "N/D";
    $("prochaine-discipline").textContent = pro ? (libelleDiscipline(pro.discipline) || "N/D") : "N/D";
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
      ouvrirArriveeAvecRepli();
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
    $("btn-arrivee").addEventListener("click", basculerArrivee);
    actualiser(); // chargement immédiat à l'ouverture
  }

  document.addEventListener("DOMContentLoaded", init);
  return { actualiser };
})();
