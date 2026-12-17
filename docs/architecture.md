# Architecture

## Vue d'ensemble

```
┌─────────────┐   HTTPS / WebSocket   ┌──────────────┐     ┌─────────────┐
│ Client PC   │ ◄───────────────────► │ API backend  │◄───►│ PostgreSQL  │
│ (desktop)   │                       │ (REST + WS)  │     │ + Redis     │
└─────────────┘                       └──────────────┘     └─────────────┘
        │                                    │
        │  détection locale des jeux         │  paiements (Stripe)
        ▼                                    ▼
   registre Windows,                          abonnement Premium
   dossiers Steam/Epic/Riot/...,
   API Steam Web
```

## Pile technique (validée)

- **Client PC** : Electron + TypeScript + React
- **Backend** : Node.js + NestJS (REST + Socket.io pour le temps réel)
- **Données** : PostgreSQL (persistant) + Redis (cache, sessions, temps réel)
- **Auth** : JWT + refresh tokens
- **Paiement** : Stripe (abonnement Premium)

## Modules fonctionnels

| Module        | Responsabilité |
|---------------|----------------|
| `games`       | Détection auto des jeux installés, ajout/suppression manuelle, plateformes (Steam, Epic, Riot, Ubisoft, EA) |
| `friends`     | Amis, profils (pseudos, niveaux, stats), activité gaming, comparaison de stats |
| `sessions`    | Création de sessions de jeu, invitations, rejoindre une session |
| `tournaments` | Création de tournois, formats, génération du bracket (aléatoire / équilibré), résultats, qualifications, finales |
| `social`      | Classements privés, partage de clips et de résultats |

## Organisation du dépôt (monorepo)

```
apps/desktop/        client PC Electron + React
apps/api/            backend NestJS
packages/shared-types/  types TS partagés client/serveur
docs/                architecture + ADR
```

## Flux temps réel (WebSocket)

Statut des amis, invitations de session, notifications de tournoi → poussés
par le serveur via Socket.io, avec Redis comme adaptateur multi-instances.
