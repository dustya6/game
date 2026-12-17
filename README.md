# gamers-hub

Application PC sociale et compétitive pour gamers : détection des jeux installés,
amis et profils, organisation de parties, tournois et statistiques comparatives.

## Vision

Une app moderne, fluide et professionnelle, avec une vraie dimension sociale
(amis, activité, classements privés) et compétitive (sessions, tournois).

## Fonctionnalités principales

1. **Détection automatique des jeux** (Steam, Epic, Riot, Ubisoft, EA...) + ajout manuel
2. **Amis et profils** : pseudos, niveaux, statistiques, comparaison entre amis
3. **Sessions de jeu** : création, invitations, rejoindre une partie
4. **Tournois** : formats personnalisés, bracket auto (aléatoire ou équilibré), résultats
5. **Social** : classements privés, partage de clips et résultats

## Modèle économique

- Version gratuite avec les fonctionnalités principales
- Abonnement Premium (statistiques avancées, options supplémentaires)

## Structure

```
apps/
  desktop/          # client PC (application lourde)
  api/              # backend (REST + WebSocket)
packages/
  shared-types/     # types TypeScript partagés
docs/               # architecture et décisions (ADR)
```

Voir [docs/architecture.md](docs/architecture.md) pour le détail.
