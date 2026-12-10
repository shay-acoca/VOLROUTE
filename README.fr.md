# VOLTROUTE AI

[English](README.md) · **Français** · [עברית](README.he.md)

[![CI](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml/badge.svg)](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml)

Une application web pour les conducteurs de voitures électriques en Israël : où recharger, si la voiture arrivera à destination, combien de temps cela prend et combien cela coûte.

<a href="https://voltroute-ai-qnvj.onrender.com"><img src="public/film/01-intro.webp" alt="Le concept VOLTROUTE GT dans la scène d'ouverture du film, rendu en temps réel avec three.js" width="100%"></a>

**[Démo en ligne → voltroute-ai-qnvj.onrender.com](https://voltroute-ai-qnvj.onrender.com)** · site statique, toujours actif, sans compte

## Présentation

Les cartes de bornes listent des prises, pas des réponses. VOLTROUTE AI part de votre voiture et de son niveau de batterie, et indique les stations réellement atteignables et utilisables, le temps d'une recharge à 80 % et si un trajet demande un arrêt. Chaque chiffre dit d'où il vient : votre saisie, le catalogue des véhicules, OpenStreetMap ou une estimation.

## Fonctionnalités principales

- **Accueil** : choisissez votre voiture, réglez le niveau de batterie et voyez l'autonomie estimée sur une jauge, avec un accès direct au planificateur d'itinéraire et aux bornes à portée.
- **Tableau de bord** : batterie et autonomie, prochaine borne compatible (distance, puissance, temps et coût jusqu'à 80 %), vérification rapide d'un trajet, dépenses et entretien. Chaque nombre porte une étiquette : *Your input*, *EV Database*, *OpenStreetMap*, *Estimate* ou *Simulation*.
- **Carte des bornes** d'Israël à partir d'OpenStreetMap : recherche par ville, filtres de puissance, de connecteur et d'opérateur, compatibilité avec votre voiture, et liens vers Waze, Google Maps et Plans d'Apple. La carte peut s'incliner en 3D.
- **Planificateur d'itinéraire** : trajet routier, consommation selon la vitesse, la température, la climatisation et le dénivelé, arrêts de recharge et courbe de batterie.
- **Showroom** : 22 versions vérifiées sur EV Database, comparateur, et une recommandation qui classe les voitures selon votre distance quotidienne, vos longs trajets et la recharge à domicile, avec les raisons.
- **Studio de recharge à domicile** : neuf situations de stationnement illustrées par des photos, la puissance de borne adaptée, et un aperçu sur votre propre photo, traitée dans le navigateur.
- **Volt AI** : un assistant local à base de règles pour l'autonomie, la recharge, les trajets, l'entretien de la batterie, la consommation et la compatibilité. Il indique ce qu'il ne peut pas savoir.
- **Le film** (accueil) : un film 3D en dix scènes piloté par le défilement : rayons X, vue éclatée, batterie, un vrai trajet en Israël, un vrai arrêt de recharge. Voir *Le film* plus bas.
- **Anatomie électrique** : la même voiture en 3D libre, système par système.
- Anglais, hébreu, français, russe et arabe, avec mise en page de droite à gauche.

## Technologies

<p><img src="https://skillicons.dev/icons?i=ts,react,vite,tailwind,threejs,vitest,githubactions" alt="TypeScript, React, Vite, Tailwind CSS, Three.js, Vitest, GitHub Actions" height="40"></p>

| Partie | Technologies |
| --- | --- |
| Application | React 19, TypeScript, Vite, React Router, Tailwind CSS 4 |
| Carte et 3D | MapLibre GL avec les tuiles OpenFreeMap, three.js (glTF + meshopt, post-traitement, reflets plans) |
| Film | Timeline de défilement en TypeScript, défilement natif, Web Audio, polices Anybody, Outfit et Martian Mono (OFL) |
| Données | Stations OpenStreetMap (mise à jour hebdomadaire), catalogue de véhicules vérifié sur EV Database, itinéraires OSRM |
| Qualité | oxlint, TypeScript strict, Vitest, Playwright |
| Hébergement | GitHub Actions, Render (site statique) |

## Fonctionnement

1. **Votre voiture.** La voiture et son niveau de batterie sont enregistrés dans le navigateur (`src/lib/store.ts`). Il n'y a ni compte ni connexion au véhicule : le niveau est celui que vous réglez.
2. **Les stations.** `scripts/fetch-stations.mjs` transforme les données OpenStreetMap en `public/data/stations.json` ; une GitHub Action les met à jour chaque semaine.
3. **Le classement.** `findChargers` (`src/lib/core.ts`) vérifie la compatibilité des connecteurs et de la puissance de chaque station avec la voiture, estime la distance et la batterie à l'arrivée, garde une réserve de 10 %, puis classe selon le mode choisi et explique chaque choix.
4. **Les estimations.** `estimateCharge` donne le temps et le coût jusqu'à 80 % ; `quickTrip` et `planTrip` estiment l'énergie d'un trajet ; `recommendVehicles` (`src/lib/insights.ts`) classe le catalogue en n'utilisant que ses propres chiffres.
5. **L'affichage.** Les pages montrent ces résultats avec leur étiquette de source. Les prix ne sont affichés que s'ils sont renseignés dans OpenStreetMap ; sinon, les tarifs par défaut, modifiables, sont utilisés et signalés comme estimation. La disponibilité en direct n'est jamais présentée comme connue.

## Le film (page d'accueil)

| Rayons X | Vue éclatée | Batterie | Recharge |
| :---: | :---: | :---: | :---: |
| <img src="public/film/03-xray.webp" alt="X-ray scene" width="200"> | <img src="public/film/04-explode.webp" alt="Exploded view" width="200"> | <img src="public/film/05-battery.webp" alt="Battery cells" width="200"> | <img src="public/film/09-powerup.webp" alt="Charging scene" width="200"> |

<sub>Images rendues à partir du film en ligne par <code>scripts/capture-film.mjs</code> ; le site les affiche pendant le chargement de la 3D ou sans WebGL.</sub>


La page d'accueil s'ouvre sur un film en dix scènes piloté par le défilement, image par image, dans les deux sens : **The future is electric → Designed to perform → Beyond the surface → Engineered from within → The heart of electric power → Reassembly → Electric motion → Intelligent routing → Power up → Never stop moving**, jusqu'au tableau de bord et au reste de l'application.

- **De la 3D en temps réel, pas des vidéos.** Un seul canvas three.js affiche la voiture, sa plateforme électrique et trois décors (laboratoire noir, route de nuit, station de recharge). `src/film/timeline.ts` est le scénario : chaque valeur (trajectoire de caméra, lumières, nappe laser, éclatement, vitesse, batterie, carte) est une fonction pure de la progression du défilement ; remonter rembobine donc le film. Sa continuité est vérifiée par des tests unitaires.
- **La voiture** est un modèle glTF détaillé (« Car Concept » d'Eric Chadwick, CC BY 4.0, Khronos glTF Sample Assets) repris en concept VOLTROUTE GT : peinture titane vernie, tissage carbone, cuir, vitrage transmissif, étriers bleus, combiné d'instruments électrique, logos retirés (`scripts/build-car.mjs`, meshopt avec maillages simplifiés + WebP, 1,8 Mo). Les roues sont construites en code (`src/film/wheel.ts`) : jante 21 pouces à cinq doubles branches, face diamantée et concave, pneu taille basse tourné au tour, parfaitement rond et centré sur son axe, avec un disque de flou de mouvement à haute vitesse pour que les branches ne stroboscopent pas. Portes, capot, roues, sièges et panneaux sont de vraies pièces séparées, que la vue éclatée écarte.
- **La plateforme électrique** est modélisée en code à l'échelle réelle (`src/film/powertrain.ts`) : environ 1 090 cellules au format 4680 (218s5p, instanciées), barres de liaison, plaque de refroidissement, traverses, carte BMS, deux groupes motopropulseurs avec stator, épingles de cuivre et rotor ouverts en coupe, onduleurs, demi-arbres, suspension à double triangle avec combinés, longerons aluminium, radiateur et circuit de refroidissement, et câbles haute tension orange parcourus par le courant.
- **Le rendu :** éclairage de studio capturé dans un cube de réflexion, reflets plans au sol, ombres de contact analytiques, tone mapping ACES, bloom, léger grain ; les rayons X sont une nappe laser qui découpe la peinture et révèle une coque en Fresnel.
- **Une histoire réelle quand c'est possible :** le trajet est l'itinéraire routier OSRM Tel-Aviv → Rosh Pina (131 km jusqu'à l'arrêt), l'arrêt est la station Afcon EV de Karmiel cartographiée sur OpenStreetMap (4 × CCS2, 180 kW), et la décision, le niveau à l'arrivée et le temps de recharge viennent des fonctions de l'application (`src/film/story.ts`). La scène de carte utilise MapLibre et les tuiles OpenFreeMap. Tout ce qui concerne la voiture elle-même est une **donnée de démonstration**, signalée comme telle à l'écran.
- **Ouverture et soufflerie :** un trait de lumière traverse l'écran et découvre la voiture ; les titres montent lettre par lettre ; dans *Designed to perform*, la caméra tient le profil pendant que le vent monte (filets sur un canvas 2D, un chiffre géant debout derrière la voiture dans la scène 3D, la mesure dans le coin) jusqu'à ce que le coefficient de traînée soit mesuré. Les mesures sont composées dans une mono condensée, les pièces sont annotées par des étiquettes numérotées sur un trait fin.
- **Son (coupé par défaut) :** l'air de la soufflerie, la route et le sifflement du moteur électrique, le freinage régénératif, le bourdonnement du laser pendant les scans et celui de la borne, ainsi que de courts signaux (mise sous tension, trappe de recharge, prise, début et fin de recharge), tous synthétisés en Web Audio à partir de l'état du film (`src/film/sound.ts`), sans fichier audio.
  Un curseur de volume accompagne le bouton ; le choix et le volume restent dans le navigateur, le son ne revient qu'au clic suivant du visiteur et il est suspendu quand l'onglet est masqué.
- **Après le film :** une démonstration à appui long, 0–100 km/h dans le temps de démo du concept, avec un cadran, l'image qui se penche et le son du moteur. Relâcher freine à environ 1 g. La puissance batterie (kW, négative en régénération) et l'énergie nette (Wh) sont calculées à partir de l'inertie, de la traînée et de la résistance au roulement avec la masse et le Cx de démo du concept (`src/film/drive.ts`, testé ; `src/film/Launch.tsx`).
- **Sur tous les appareils :** niveaux de qualité (reflets, bloom, résolution) avec une taille de rendu qui s'adapte pour tenir 60 images/s et un passage au niveau inférieur seulement si cela ne suffit pas, bouton *Mode allégé*, cadrage adapté aux écrans verticaux, défilement natif, et une image fixe par scène (`public/film`, rendue par `scripts/capture-film.mjs`) affichée pendant le chargement, sans WebGL ou quand le système demande moins d'animations. Une version texte du film est lue par les lecteurs d'écran, et le bouton *Passer le film* mène directement à l'application.
- **Anatomie électrique** (`/anatomy`) réutilise la même voiture en vue libre : faites-la tourner, cliquez sur un système pour ouvrir son chapitre.

## Architecture

```
src/
├── film/         le film d'accueil : scénario (timeline), voiture, plateforme électrique, décors, rendu, textes, scène de carte
├── pages/        Home, Dashboard, MapPage, RoutePlanner, Vehicles, HomeCharging, Assistant, Anatomy, …
├── components/   kit d'interface (jauge, étiquettes de source, photos), schéma
├── lib/          fonctions pures : compatibilité, portée, temps et coût de recharge, trajets, recommandations, règles de l'assistant
└── data/         catalogue de véhicules, villes, bornes domestiques, photos sous licence
public/models/    la voiture (glTF, meshopt + WebP)    public/film/   une image fixe par scène
scripts/          extraction des stations OpenStreetMap, préparation du modèle, capture des images du film
```

Les calculs de `src/lib` ne contiennent aucun code d'interface : ils sont testés seuls.

## Lancer le projet

```bash
npm ci
npm run dev          # http://localhost:5173
npm run data         # facultatif : mettre à jour les stations depuis OpenStreetMap
npm run model        # facultatif : reconstruire public/models/voltroute-gt.glb depuis la source Khronos
npm run stills       # facultatif : refaire les images fixes du film (avec `vite preview` lancé, voir le script)
npm run trailer      # facultatif : rendre une courte bande-annonce du film image par image (FFmpeg requis)
```

Aucune variable d'environnement n'est nécessaire.

## Tests

```bash
npm run lint         # oxlint
npm run typecheck
npm test             # 44 tests unitaires : calculs, recommandations, trajets, scénario et histoire du film
npm run build
npm run test:e2e     # 46 tests Playwright, ordinateur et mobile émulé, WebGL logiciel
```

La CI les lance tous à chaque push. Une suite responsive (e2e/responsive.spec.ts) ouvre chaque page de 320 px à 1920 px, en portrait et en paysage, et échoue en cas de débordement horizontal (mesuré par rapport à la largeur de l’écran), de commande plus petite qu’une cible tactile de 44 px, d’erreur JavaScript ou d’image cassée ; elle vérifie aussi le menu mobile (focus gardé dans le menu, Échap, défilement bloqué, droite à gauche), le panneau de la carte et l’assistant clavier ouvert. Ces tests tournent en émulation Chromium, pas sur de vrais appareils.

## État du projet

**Application fonctionnelle, version 3 : le film.** J'ai rédigé le cahier des charges, choisi les sources de données et vérifié les résultats ; des assistants de code IA ont aidé à écrire et tester une grande partie du code. Je relis chaque changement et je peux expliquer chaque partie.

Limites connues : la couverture dépend de ce qui est cartographié dans OpenStreetMap, les prix sont rarement connus et la disponibilité jamais ; les chiffres des véhicules concernent les versions européennes ; la voiture du film est un concept basé sur un modèle CC BY 4.0 (crédité à l'écran et sur la page Credits) et ses chiffres sont des données de démonstration ; la 3D tourne en temps réel, son rendu dépend donc de l'appareil (des images fixes la remplacent sans WebGL). L'application n'est affiliée à aucun constructeur ni réseau de recharge.

## Démo en ligne

**https://voltroute-ai-qnvj.onrender.com** (site statique, toujours disponible)

© 2026 Shay Acoca, tous droits réservés (le code est public en lecture, sans licence de réutilisation). Données des stations © contributeurs OpenStreetMap (ODbL). Les crédits photo sont listés sur la page Credits.
