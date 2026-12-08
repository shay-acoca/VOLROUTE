# VOLTROUTE AI

[English](README.md) · **Français** · [עברית](README.he.md)

[![CI](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml/badge.svg)](https://github.com/shay-acoca/VOLROUTE/actions/workflows/ci.yml)

Une application web pour les conducteurs de voitures électriques en Israël : où recharger, si la voiture y arrivera, combien de temps cela prend et combien cela coûte.

**Démo en ligne :** https://voltroute-ai-qnvj.onrender.com (site statique, toujours disponible)

## Pourquoi ce projet

Les cartes de bornes listent des prises, pas des réponses. Je voulais un seul endroit qui part de la voiture et de son niveau de batterie, et qui dit quelles bornes sont vraiment accessibles et utiles, en montrant son raisonnement.

## Fonctionnalités principales

- **Carte de recharge** d'Israël avec les bornes OpenStreetMap, regroupement, recherche et filtres, plus des liens Waze, Google Maps et Apple Plans. La carte s'incline en 3D, avec les bâtiments en relief.
- **Find My Charger** : classe les bornes selon l'accessibilité (avec 10 % de réserve), la puissance utilisable, le temps et le coût jusqu'à 80 %, et explique chaque choix.
- **Planificateur de trajet** : itinéraire routier, estimation de consommation (vitesse, température, climatisation, dénivelé), arrêts de recharge et courbe de batterie. Les hypothèses sont affichées.
- **Studio de recharge à domicile** : neuf situations de stationnement, une puissance de borne recommandée, et un visualiseur qui place une borne sur votre propre photo, traitée dans le navigateur.
- **Batterie et entretien** : conseils LFP et NMC, journal de recharge, et un guide des pièces qui sépare l'entretien courant du travail de professionnel. Aucune instruction haute tension.
- **3D en temps réel** (three.js) : un modèle de voiture original tourne au scroll, puis devient transparent pour montrer la batterie, les moteurs et le refroidissement. Sur la page d'anatomie, on la fait tourner et on clique sur une pièce.
- **Volt AI** : un assistant local, à base de règles, en anglais, français et hébreu.
- Interface en anglais, hébreu, français, russe et arabe, de droite à gauche pour l'hébreu et l'arabe.

## Technologies

React 19, TypeScript, Vite, React Router, Tailwind CSS 4, three.js, MapLibre GL (tuiles OpenFreeMap), Vitest, Playwright, GitHub Actions. Hébergé sur un site statique Render gratuit.

## Fonctionnement

- `src/lib` : des fonctions pures pour la compatibilité, l'accessibilité, le temps de charge, le coût et l'énergie du trajet. Elles sont testées et ne contiennent pas d'interface.
- `src/data` : le catalogue de véhicules (22 versions, chacune vérifiée sur EV Database) et l'instantané des bornes.
- `scripts/fetch-stations.mjs` : transforme les données OpenStreetMap en `public/data/stations.json`. Une GitHub Action hebdomadaire les rafraîchit, avec Overpass d'abord et Geofabrik en secours.
- `src/three` : la voiture 3D, construite en code, et les images-clés de la caméra, testées comme fonctions pures.
- Les données personnelles (garage, journal de recharge, favoris) restent dans le navigateur. Pas de compte, pas de clé d'API.

## Lancer en local

```bash
npm ci
npm run dev          # http://localhost:5173
npm run data         # facultatif : rafraîchit les bornes depuis OpenStreetMap
```

Aucune variable d'environnement n'est nécessaire.

## Tests

```bash
npm run typecheck
npm test             # tests unitaires (calculateurs, images-clés de la caméra 3D)
npm run build
npm run test:e2e     # Playwright, émulation ordinateur et mobile
```

La CI les lance tous à chaque push.

## Limites connues

- La couverture dépend de ce qu'OpenStreetMap a cartographié : toutes les bornes d'Israël n'y sont pas. Les prix sont rarement connus, et la disponibilité en direct n'est jamais présentée comme connue.
- Les chiffres des véhicules concernent les versions européennes. Les données de l'importateur israélien font foi.
- L'application n'est pas reliée aux voitures : c'est vous qui saisissez le niveau de batterie.
- La voiture 3D est un modèle générique original, pas une marque précise. L'application n'est liée à aucun constructeur ni réseau de recharge.

## Ma façon de travailler

J'ai écrit le cahier des charges, choisi les sources de données et vérifié les résultats. Des assistants de code IA (Claude) ont écrit et testé une grande partie du code. Je relis chaque changement et je peux expliquer chaque partie.

Dépôt privé · © 2026 Shay Acoca, tous droits réservés. Données des bornes © contributeurs OpenStreetMap (ODbL).
