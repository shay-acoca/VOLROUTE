# VOLTROUTE AI

[English](README.md) · **Français** · [עברית](README.he.md)

[![CI](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml/badge.svg)](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml)

Une application web pour les conducteurs de voitures électriques en Israël : où recharger, si la voiture arrivera à destination, combien de temps cela prend et combien cela coûte.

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
- **3D en temps réel** (three.js) : un modèle de voiture original qui tourne au défilement et devient transparent pour montrer la batterie et les moteurs.
- Anglais, hébreu, français, russe et arabe, avec mise en page de droite à gauche.

## Technologies

<p><img src="https://skillicons.dev/icons?i=ts,react,vite,tailwind,threejs,vitest,githubactions" alt="TypeScript, React, Vite, Tailwind CSS, Three.js, Vitest, GitHub Actions" height="40"></p>

| Partie | Technologies |
| --- | --- |
| Application | React 19, TypeScript, Vite, React Router, Tailwind CSS 4 |
| Carte et 3D | MapLibre GL avec les tuiles OpenFreeMap, three.js |
| Données | Stations OpenStreetMap (mise à jour hebdomadaire), catalogue de véhicules vérifié sur EV Database, itinéraires OSRM |
| Tests et hébergement | Vitest, Playwright, GitHub Actions, Render (site statique) |

## Fonctionnement

1. **Votre voiture.** La voiture et son niveau de batterie sont enregistrés dans le navigateur (`src/lib/store.ts`). Il n'y a ni compte ni connexion au véhicule : le niveau est celui que vous réglez.
2. **Les stations.** `scripts/fetch-stations.mjs` transforme les données OpenStreetMap en `public/data/stations.json` ; une GitHub Action les met à jour chaque semaine.
3. **Le classement.** `findChargers` (`src/lib/core.ts`) vérifie la compatibilité des connecteurs et de la puissance de chaque station avec la voiture, estime la distance et la batterie à l'arrivée, garde une réserve de 10 %, puis classe selon le mode choisi et explique chaque choix.
4. **Les estimations.** `estimateCharge` donne le temps et le coût jusqu'à 80 % ; `quickTrip` et `planTrip` estiment l'énergie d'un trajet ; `recommendVehicles` (`src/lib/insights.ts`) classe le catalogue en n'utilisant que ses propres chiffres.
5. **L'affichage.** Les pages montrent ces résultats avec leur étiquette de source. Les prix ne sont affichés que s'ils sont renseignés dans OpenStreetMap ; sinon, les tarifs par défaut, modifiables, sont utilisés et signalés comme estimation. La disponibilité en direct n'est jamais présentée comme connue.

## Architecture

```
src/
├── pages/        Home, Dashboard, MapPage, RoutePlanner, Vehicles, HomeCharging, Assistant, …
├── components/   kit d'interface (jauge de batterie, étiquettes de source, photos), canvas 3D, schéma
├── lib/          fonctions pures : compatibilité, portée, temps et coût de recharge, trajets, recommandations, règles de l'assistant
├── data/         catalogue de véhicules, villes, bornes domestiques, photos sous licence avec crédits
└── three/        la voiture 3D construite en code, images-clés de la caméra
scripts/          extraction des stations depuis OpenStreetMap
```

Les calculs de `src/lib` ne contiennent aucun code d'interface : ils sont testés seuls.

## Lancer le projet

```bash
npm ci
npm run dev          # http://localhost:5173
npm run data         # facultatif : mettre à jour les stations depuis OpenStreetMap
```

Aucune variable d'environnement n'est nécessaire.

## Tests

```bash
npm run typecheck
npm test             # 36 tests unitaires : calculs, recommandations, vérification de trajet, images-clés 3D
npm run build
npm run test:e2e     # 25 tests Playwright, ordinateur et émulation mobile
```

La CI les lance tous à chaque push. Les tests de bout en bout vérifient aussi que chaque page tient sur un écran de téléphone sans défilement horizontal.

## État du projet

**Application fonctionnelle, version 2, en ligne.** J'ai rédigé le cahier des charges, choisi les sources de données et vérifié les résultats ; des assistants de code IA ont aidé à écrire et tester une grande partie du code. Je relis chaque changement et je peux expliquer chaque partie.

Limites connues : la couverture dépend de ce qui est cartographié dans OpenStreetMap, les prix sont rarement connus et la disponibilité jamais ; les chiffres des véhicules concernent les versions européennes ; la voiture 3D est un modèle générique original, pas une marque précise. L'application n'est affiliée à aucun constructeur ni réseau de recharge.

## Démo en ligne

**https://voltroute-ai-qnvj.onrender.com** (site statique, toujours disponible)

Dépôt privé · © 2026 Shay Acoca, tous droits réservés. Données des stations © contributeurs OpenStreetMap (ODbL). Les crédits photo sont listés sur la page Credits.
