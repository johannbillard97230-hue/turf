# TURFMETRICS PRO

Application web personnelle d'analyse hippique, organisée en **deux espaces** :

- un **espace public** épuré (visiteurs) : le nom TURFMETRICS PRO, la carte
  « MES 8 CHEVAUX » (les 8 chevaux sélectionnés, numéros et noms) et le
  bouton « RAFRAÎCHIR » — rien d'autre n'est affiché (aucune source,
  aucune méthode, aucun texte technique) ;
- un **espace administrateur** (propriétaire) : le tableau d'analyse
  complet, protégé par un **mot de passe vérifié côté serveur**
  (variable d'environnement Netlify — voir « Accès administrateur »).

Partants du Quinté+ du jour classés par **valeur décroissante** (valeur
propriétaire pronostics-turf.info, reprise à l'identique), citations de la
revue de presse, statistiques et sélection de 8 chevaux — **calculée
automatiquement** à chaque actualisation (pronostic automatique, voir plus
bas), ajustable manuellement dans l'espace admin jusqu'à l'actualisation
suivante.

## Principes

- Aucune base de données, aucun compte utilisateur, aucun historique.
  Le mot de passe administrateur est vérifié côté serveur (variable
  d'environnement) ; la session est un cookie signé, rien n'est stocké.
- Les données sont récupérées à la demande (bouton « Rafraîchir »
  et à l'ouverture). Dans l'espace admin, la sélection des 8 chevaux vit
  en `sessionStorage` (elle disparaît à la fermeture de l'onglet).
- Aucune donnée n'est fabriquée ni modifiée : une information indisponible
  affiche **N/D** ; un cheval « non cité » dans la revue de presse affiche **0**.
- Le **rapport de récupération** s'efface automatiquement **3 secondes**
  après chaque actualisation (fondu puis disparition) ; il réapparaît à
  l'actualisation suivante.
- Sur mobile (≤ 880 px), le bandeau des états des sources est repliable
  (« Réduire / Afficher les états ») pour dégager l'écran vers la course et
  les chevaux ; développé par défaut, l'état est conservé en mémoire pendant
  la navigation et les statuts continuent de se mettre à jour. La présentation
  ordinateur est inchangée.

## Sources

| Rôle | Source | Contenu |
|---|---|---|
| Valeur | pronostics-turf.info — `presse-partants-pmu.php` | valeur brute publiée (« sa valeur »), âge, n° à la corde, jockey/driver, entraîneur, gains, statistiques courses / victoires / placés, déferrage de la course du jour |
| Citations | pronostics-turf.info — `liste-synthese-de-pronostics-turf.php` | « LISTE RÉCAPITULATIVE — Position / Numéro / Fois cité » de la revue de presse hippique |
| Sexe/Âge & musique | Fiches Canalturf | sexe, âge, musique, 3 dernières sorties (reconstruites sur la musique — voir ci-dessous), réunion/course |
| Cotes PMU | Canalturf — page « /cotes/ » de la course | historique horodaté des cotes PMU par cheval (relevés ~toutes les 10 min) : « Cote actuelle » = dernier relevé, « Cote matin » = référence figée (voir ci-dessous), « Variation depuis le matin » = (actuelle − référence) / référence × 100, heure du relevé affichée |
| Valeurs handicap | Canalturf — page « pronostics-PMU » de la course | colonnes « Val. », « Poids », « Corde » et musique du tableau des partants (handicaps de plat uniquement) |
| Corde (plat) | Canalturf — page « pronostics-PMU » de la course (colonne « Corde », noms vérifiés dossard par dossard) ; turf-fr.com — `/quinte/` puis fiche « partants » en secours | numéro de corde réel (stalles de départ) des courses de plat, que pronostics-turf.info ne publie pas (en plat, « Poteau » est remplacé par « Poids ») — sans objet en attelé (déjà fourni par la source des valeurs) et en haies (corde à droite/gauche, pas de numéros) |
| Arrivée & prochaine course | Canalturf — page résultat de la course du jour (dérivée du pronostic, comme les cotes) en priorité, médaillon « dernières courses support Quinté+ » en repli ; page `courses_liste_pronostics_demain.php` | arrivée du dernier Quinté+ disputé (8 premiers : place, dossard, nom) — la page résultat de la course du jour est mise en ligne dès l'arrivée, souvent avant le médaillon ; heure de la prochaine course — aujourd'hui si la course du jour n'est pas courue, demain sinon (comparaison sur les dates publiées, jamais sur l'horloge du navigateur) |

Les cotes ne sont pas lues directement sur PMU : l'API officielle est
géo-restreinte à la France et inaccessible depuis les fonctions Netlify
(hébergées hors de France). La page Canalturf, déjà utilisée par
l'application, publie le même flux de cotes PMU avec historique — elle est
donc la source retenue. Si la série n'est pas encore publiée (plus de ~2 h
avant la course) ou si un cheval n'a qu'un seul relevé, la colonne affiche
**N/D** — aucune cote n'est estimée.

Les pages pronostics-turf.info sont publiées en windows-1252 : la couche de
récupération détecte automatiquement le charset (UTF-8 strict, sinon
windows-1252) et les proxys relaient les octets bruts sans conversion.

**Protection anti-bot** : pronostics-turf.info est passé derrière une
vérification YOORhosting (challenge JavaScript « Vérification de sécurité »).
Les proxys la résolvent automatiquement : un POST signé (en-tête `X-YOOR-L7`)
vers `/__yg_l7_js_pass_https` pose un cookie de passage (`yg_l7_pass`,
~30 jours), mémorisé le temps de vie de l'instance serverless, puis la page
demandée est servie normalement. Si la réponse reste une page de vérification,
le challenge est rejoué une fois avant d'échouer. Aucune donnée n'est stockée
hors du processus.

**Cohérence entre sources (anti-mélange de courses)** : en soirée, la presse
(source des valeurs) bascule sur la course du lendemain alors que la page
Quinté Canalturf peut être restée sur celle du jour — et inversement le matin.
Fusionner par n° de dossard deux courses différentes afficherait la fiche, la
corde et les cotes d'un autre cheval sous le nom du premier. Avant toute
fusion, les **noms des chevaux sont comparés dossard par dossard** (forme
normalisée : majuscules, sans accents ni signes). Si les courses diffèrent, la
course de la presse est recherchée dans les listes de pronostics Canalturf
(date + hippodrome + icône Quinté+, puis nouvelle vérification nom par nom sur
sa page pronostics) ; si elle reste introuvable, aucune donnée Canalturf n'est
fusionnée (`N/D`, jamais de mélange). turf-fr.com subit le même contrôle : la
date de la course figure dans l'URL de sa fiche — si elle diffère de la date
publiée par la presse, ses numéros de corde sont ignorés, et chaque corde
n'est appliquée que si le nom du cheval concorde. Note : turf-fr.com a
retiré la mention « Corde N » de ses fiches partants — la page pronostics
Canalturf (course vérifiée nom par nom) est donc la source principale des
numéros de corde en plat, turf-fr.com restant un secours lorsqu'il publie
encore l'information. L'arrivée affichée est toujours la **page résultat
datée la plus récente** parmi les candidates (course de la page Quinté,
course analysée, médaillon).

**3 dernières sorties : la musique prime sur le tableau des performances**.
Sur une fiche Canalturf, le champ « Perf. » (la musique) est la liste complète
et à jour des sorties du cheval, tandis que le tableau « Dernières
performances PMU » de la même fiche est parfois incomplet ou en retard (des
courses récentes y manquent — vérifié sur les fiches réelles). Afficher
uniquement le tableau ferait donc croire que la dernière sortie d'un cheval
est une 4ème place alors que sa musique publie une victoire depuis. Les 3
sorties affichées sont donc **construites sur les jetons de la musique**
(la place affichée — au format musique : `4a`, `0p`, `Da`, `6(h)`… —
vient toujours de la
musique, jamais du tableau), puis **enrichies** des dates, hippodromes et
courses du tableau par alignement en sous-séquence : chaque ligne du tableau
se rattache au prochain jeton non consommé qui concorde (place exacte 1-9,
ou classe « non placé » / incident), ce qui garantit la chronologie même
quand des courses manquent. Si la première ligne du tableau ne concorde pas
avec le premier jeton de la musique (tableau décalé), les rattachements
incertains sont refusés : seules les places exactes (1 à 9) reçoivent une
date, jamais les jetons « 0 » ou incident. Toute information non rattachée
affiche **N/D** — aucune date, aucun hippodrome n'est fabriqué. Le rapport
de récupération signale les chevaux concernés (« sorties affichées d'après
la musique… »).

**Courses de haies (steeple-chase, cross-country)** : comme le plat, elles
affichent un poids et pas de poteau, mais il n'existe pas de numéros à la
corde (la corde est simplement « à droite » ou « à gauche »). L'application
les détecte au libellé de discipline publié par la source : les pastilles
« Corde » et « Analyse du handicap » indiquent alors **Sans objet** et la
colonne corde affiche **N/D** — aucune donnée n'est fabriquée.

**Module « Analyse du handicap » (handicaps de plat uniquement)** : affiché
entre la carte course et le tableau principal, il ne s'active que si la ligne
d'identité publiée de la course contient le mot HANDICAP (et jamais en trot ni
sur une course à conditions). La **moyenne des valeurs handicap du peloton**
est calculée systématiquement, sur les seules valeurs disponibles — une valeur
absente est exclue du calcul (diviseur réduit) et affichée `N/D`, jamais
remplacée par zéro. Quatre critères, tous mesurés sur la course elle-même :

1. **valeur handicap × distance** — l'écart à la moyenne du peloton est lu
   selon la distance publiée : sur sprint (≤ 1400 m), une valeur nettement
   au-dessus du peloton est pénalisée (un cheval qui porte plus de poids n'a
   pas la distance pour revenir sur ceux qui portent moins) ; sur longue
   distance (≥ 2200 m), elle est valorisée (la classe a le temps de
   s'exprimer) ; « nettement » = au-delà de l'écart-type du peloton, mesuré
   sur la course (aucun seuil arbitraire) ;
2. **avantage poids** — résidu en kg de la régression des moindres carrés
   `poids = a + b × valeur` calibrée sur le peloton de la course (a et b
   mesurés, jamais importés ; négatif = décharge, positif = surcharge) ;
3. **forme récente** — top-5 sur les 6 dernières sorties de la musique
   publiée ;
4. **corde** — C1 à C8 favorable, au-delà défavorable, absente = critère
   exclu (jamais inventée).

Le **potentiel Top 5** est une appréciation qualitative : ≥ 2 critères
favorables sans aucun défavorable → PROFIL FAVORABLE ; ≥ 2 critères
défavorables → PROFIL MOINS FAVORABLE ; sinon PROFIL À SURVEILLER, avec une
justification chiffrée par cheval. Ce n'est pas une probabilité
mathématique. Le classement principal par VALEUR et la sélection des 8
chevaux sont strictement inchangés — le module peut justement les
contredire (ex. la plus haute valeur du handicap n'est pas favorable sur un
sprint).

## Accès administrateur (mot de passe côté serveur)

Le tableau d'analyse n'est **pas** un fichier statique : il est servi par la
fonction Netlify `admin`, qui n'ouvre l'accès qu'avec un **cookie de
session signé** délivré après vérification du mot de passe — la page
`/prive/` n'existe pas dans le site publié et le HTML de l'espace admin
n'est jamais renvoyé sans cookie valide.

1. **Définir le mot de passe** dans l'interface Netlify :
   *Site configuration → Environment variables → Add a variable* :
   - clé : `ADMIN_MDP`
   - valeur : le mot de passe de votre choix (un seul accès administrateur).
2. La variable est lue uniquement par les fonctions `auth` et `admin` :
   elle n'apparaît dans **aucun** fichier servi au navigateur.
3. Connexion : page `connexion.html` (lien discret « Accès administrateur »
   en bas de la page publique) → la fonction `auth` compare le mot de passe
   côté serveur et pose un cookie `tm_admin` **HttpOnly + Secure +
   SameSite=Lax** (signature HMAC-SHA256, expiration 12 h). Le tableau
   d'analyse s'ouvre ensuite normalement.
4. Déconnexion : bouton « Déconnexion » de la barre admin (fonction `auth`
   avec `?deconnexion=1`) — le cookie est effacé et l'accès est refermé.
5. Sans `ADMIN_MDP` configurée, la fonction `auth` répond **503** : l'accès
   est refusé — aucun contournement par défaut.

**Vercel** : la page publique et le proxy fonctionnent (`public/` est le
répertoire statique par défaut) ; la protection par mot de passe est
implémentée pour **Netlify** uniquement dans cette version.

## Déploiement (Netlify ou Vercel)

Le dossier est prêt tel quel — **aucune étape de build**.

- **Netlify** : glisser-déposer le dossier sur app.netlify.com/drop
  (ou `netlify deploy`). `netlify.toml` publie `public/`, déclare les
  fonctions et redirige `/admin/*` vers la fonction de garde.
- **Vercel** : `vercel` à la racine (espace public uniquement — voir
  « Accès administrateur »).

Les micro-fonctions (`netlify/functions/`) :

| Fonction | Rôle |
|---|---|
| `proxy.js` | relais GET vers les sources hippiques autorisées (CORS + anti-bot YOORhosting) — inchangée |
| `auth.js` | vérification du mot de passe côté serveur, délivrance/effacement du cookie de session signé |
| `admin.js` | garde de l'espace administrateur : sert `/prive/` uniquement avec un cookie valide, sinon redirection vers la connexion |
| `jeton.js` | signature et vérification HMAC du jeton de session (partagé) |

Le proxy (`netlify/functions/proxy.js` / `api/proxy.js`) relaie
uniquement des GET vers les domaines autorisés (pronostics-turf.info,
Canalturf, turf-fr.com) afin de contourner le blocage CORS du navigateur.
Sans elle, l'accès direct est bloqué par le navigateur.

## Structure

```
public/                     espace PUBLIC (répertoire publié par Netlify)
  index.html                page publique épurée (MES 8 CHEVAUX + RAFRAÎCHIR)
  connexion.html            page de connexion administrateur
  css/style.css             identité visuelle (partagée)
  js/sources.js             connecteurs + parseurs (aucune donnée inventée)
  js/cotesref.js            référence de cote figée (stockage local)
  js/classement.js          tri verrouillé — valeur décroissante
  js/pronostic.js           calcul du pronostic des 8 chevaux (méthode propriétaire)
  js/public.js              orchestration de la page publique
prive/                      espace ADMINISTRATEUR (servi par la fonction, jamais publié)
  admin.html                tableau d'analyse complet
  admin-app.js              orchestration admin (sélection, rapport, affichages)
netlify/functions/
  proxy.js                  proxy des sources (existant, inchangé)
  auth.js                   authentification (ADMIN_MDP côté serveur)
  admin.js                  garde de l'espace administrateur
  jeton.js                  jeton de session signé (HMAC-SHA256)
api/proxy.js                proxy Vercel
```

## Valeur & classement

La valeur affichée est la valeur brute publiée par pronostics-turf.info —
aucune pondération, aucun recalcul. Le classement est verrouillé : valeur
décroissante, puis citations décroissantes, puis numéro croissant en cas
d'égalité. Jamais de tri sur les cotes.

## Repères visuels

- **Or** : cheval(s) avec le plus grand nombre de victoires (ex æquo inclus).
- **Turquoise** : cheval(s) avec le plus grand nombre de places (ex æquo inclus).
- **3 dernières sorties** : affichées au format de la musique publiée —
  la place (ou le code incident) suivie de la lettre de discipline :
  `8a` = 8ème en attelé, `6p` = 6ème en plat, `2m` = 2ème en monté,
  `0a` = non placé, `Da` = distancé en attelé ; haies et steeple-chase
  entre parenthèses : `6(h)`, `0(s)`. Coloration : 1er en vert, 2ème en
  bleu, 3ème en orange, 4ème en violet, 5ème en rose — les autres
  résultats gardent l'apparence
  standard, l'ordre chronologique est conservé. Les sorties sont
  reconstruites sur la musique de la fiche (voir plus haut) : la place vient
  de la musique publiée, la date et l'hippodrome du tableau des
  performances uniquement lorsque le rattachement est certain — sinon
  `N/D`. **Date en couleur** : quand une sortie est un top-5 (1er à
  5ème) sur l'hippodrome de la course analysée, sa date reprend la
  couleur de la place — repère immédiat des performances sur la piste
  du jour (comparaison sur le nom d'hippodrome publié, jamais déduite ;
  pas de coloration si l'hippodrome est `N/D`). Le classement reste celui
  de la valeur décroissante (la colonne « Rang » a été retirée).
- **Colonne Déferrage** : déferrage de la course du jour — `D4` (déferré des 4),
  `DA` (antérieur), `DP` (postérieur), `—` (non déferré), `N/D` si la source
  ne le précise pas (aucune valeur inventée). **En course de plat**, le
  déferrage est sans objet : la colonne devient « Corde » et affiche le
  numéro de corde réel (`C1`…`C16`, pastille turquoise) publié par la page
  pronostics Canalturf (turf-fr.com en secours) — jamais déduit du dossard,
  `N/D` si indisponible. **En course de haies**, la colonne « Corde »
  affiche `N/D` : il n'y a pas de numéros à la corde.
- **Favori** : le cheval à la plus faible cote actuelle (donnée réelle des
  relevés PMU/Canalturf) est marqué d'un badge « ★ Favori » et placé en
  **position n°1 du pronostic automatique** (ex æquo : par dossard
  croissant). Sans cotes : aucun favori. Les cotes ne modifient jamais le
  classement par valeur.
- **Pronostic automatique (8 chevaux)** : la carte « Mes 8 chevaux » est
  **entièrement recalculée à chaque actualisation** (bouton « Rafraîchir »
  et chargement initial), dans cet ordre strict, sans jamais reprendre un
  numéro déjà choisi :
  1. **n°1** — le favori (plus faible cote actuelle) ;
  2. **n°2 à n°4** — le meilleur **profil combiné** valeur + citations +
     taux de réussite : sur chaque critère, les chevaux sont rangés (1 =
     meilleur, ex æquo à égalité, donnée absente reléguée en queue — jamais
     fabriquée), les rangs sont additionnés et les 3 plus petites sommes
     sont retenues (égalité → dossard croissant) ;
  3. **n°5 à n°8** — **tous les chevaux restants** (aucune condition de
     cote), rangés par le combiné citations hautes + **variation la plus
     négative** depuis la cote matin (même méthode de somme de rangs) ;
     n°5 = meilleur score, puis ordre décroissant jusqu'au n°8.
  Ajustable manuellement (cases du tableau) jusqu'à la prochaine
  actualisation, qui ré-impose le calcul. Aucune valeur n'est fabriquée ;
  une baisse de cote n'est **jamais** une garantie de performance — c'est
  un outil d'aide à la sélection, pas une prédiction.
- **Cote actuelle** : dernière cote PMU relevée par Canalturf (format PMU
  Play : 2,9 / 8,8 / 71 — décimales respectées). L'heure du dernier relevé
  figure dans l'encadré de la course (« Cotes relevées à »). Avant
  l'ouverture des relevés (~2 h avant le départ), N/D est affiché.
- **Cote matin (référence figée)** : premier relevé valide enregistré pour
  cette course sur ce navigateur. La référence candidate est le premier
  point de la série horodatée Canalturf (premier relevé publié de la
  journée) ; elle est enregistrée **une seule fois** dans le stockage local
  (`localStorage`, clé date + course + dossard) et **jamais écrasée**
  ensuite, quel que soit le nombre d'actualisations — une nouvelle course
  ou une nouvelle journée crée ses propres références. L'heure du premier
  relevé est affichée sous la cote : si la première consultation a lieu
  après l'ouverture des relevés, l'heure le montre (jamais présentée comme
  un relevé du matin si elle a été obtenue plus tard). Aucune cote manquante
  ou nulle ne devient une référence. Limites assumées : les références
  vivent dans le navigateur de l'appareil — elles ne sont pas partagées
  entre appareils et disparaissent si les données du navigateur sont
  effacées ; les références des journées passées sont purgées au chargement.
- **Variation depuis le matin** : `(actuelle − référence) / référence × 100`
  — toujours par rapport à la référence figée, jamais au relevé précédent —
  arrondie à 0,1 pt pour l'affichage. Baisse = vert (▼), hausse = orange (▲),
  cote stable = gris (▶). Aucun calcul si une des deux cotes manque ou si la
  référence vaut 0 : N/D. Une variation — à la baisse comme à la hausse —
  n'est en aucun cas une garantie de performance ou de victoire : ce n'est
  qu'une évolution de la cote PMU.
- **Dernière arrivée Quinté+** : les 8 premiers du dernier Quinté+ disputé
  (place, dossard, nom — repris à l'identique de la page résultat Canalturf,
  avec la date de la course affichée). Dès que la course du jour est courue,
  son résultat est lu directement sur sa page résultat (dérivée du lien
  pronostic, comme les cotes) : il est affiché sans attendre que la liste
  « dernières courses » de Canalturf soit actualisée. Places colorées comme
  les sorties : 1er vert, 2ème bleu, 3ème orange, 4ème violet, 5ème rose,
  6-8 neutres.
- **Prochaine course** : heure de départ lue telle que publiée (sans
  conversion de fuseau horaire), avec la **date réelle de la course**
  (publiée par la source, format JJ/MM/AAAA). Si le dernier résultat
  correspond à la course du jour (dates ISO comparées), la course du jour
  est déjà courue et l'heure affichée est celle du Quinté+ suivant (lue
  sur la page des pronostics de demain, date comprise) ; sinon c'est celle
  de la course du jour. N/D si la source ne la fournit pas.
