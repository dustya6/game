# ADR 001 — Pile technique

## Statut

Accepté

## Contexte

Application PC dédiée aux gamers, avec client lourd (détection locale des jeux),
backend temps réel (amis, sessions, tournois) et monétisation par abonnement.

## Décision

- **Client PC** : Electron + TypeScript + React
  - accès au système de fichiers / registre Windows pour la détection des jeux
  - cross-platform, prototypage rapide, large écosystème
- **Backend** : Node.js + NestJS
  - REST + Socket.io (temps réel) dans la même base de code
  - TypeScript partagé avec le client via `packages/shared-types`
- **Données** : PostgreSQL + Redis
- **Auth** : JWT + refresh tokens
- **Paiement** : Stripe

## Conséquences

- Un seul langage (TypeScript) sur toute la stack → partage de types facilité
- Electron est plus lourd que Tauri mais plus rapide à faire évoluer
- Redis nécessaire pour le temps réel multi-instances
