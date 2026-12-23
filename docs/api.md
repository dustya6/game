# API REST + WebSocket

Base URL : `/api/v1`. Authentification par Bearer JWT (header `Authorization`).
Toutes les réponses d'erreur : `{ "statusCode": number, "message": string, "error": string }`.

## Auth

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | créer un compte `{ email, username, password }` |
| POST | `/auth/login` | `{ email, password }` → `{ accessToken, refreshToken }` |
| POST | `/auth/refresh` | `{ refreshToken }` → nouveaux tokens |
| POST | `/auth/logout` | révoque le refresh token |
| GET | `/auth/me` | profil de l'utilisateur connecté |

## Users / profils

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/users/:id` | profil public (pseudo, avatar, jeux, stats) |
| PATCH | `/users/me` | modifier son profil |
| GET | `/users/me/stats` | statistiques agrégées (Premium : avancées) |
| GET | `/users/:id/compare?with=me` | comparer les stats avec un ami |

## Games

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/games` | catalogue des jeux (`?q=` recherche, `?platform=`) |
| GET | `/games/:id` | détail d'un jeu |
| GET | `/users/me/games` | mes jeux (détectés + manuels) |
| POST | `/users/me/games` | ajouter un jeu manuellement `{ gameId?, name, platform, platformAccount, level, stats }` |
| PATCH | `/users/me/games/:gameId` | modifier niveau / stats / pseudo plateforme |
| DELETE | `/users/me/games/:gameId` | retirer un jeu |
| POST | `/games/detect` | remonte le résultat de la détection locale (client) `{ detected: [{ platform, externalId, name }] }` |

## Friends

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/friends` | liste d'amis (`?status=accepted`) |
| POST | `/friends` | demande d'ami `{ username }` |
| POST | `/friends/:id/accept` | accepter une demande |
| POST | `/friends/:id/block` | bloquer |
| DELETE | `/friends/:id` | supprimer / refuser |
| GET | `/friends/activity` | activité gaming temps réel des amis |

## Sessions

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/sessions` | créer `{ name, gameId, maxPlayers, scheduledAt? }` |
| GET | `/sessions` | lister (`?gameId=&status=open`) |
| GET | `/sessions/:id` | détail + participants |
| POST | `/sessions/:id/join` | rejoindre |
| POST | `/sessions/:id/leave` | quitter |
| PATCH | `/sessions/:id` | modifier (host) |
| POST | `/sessions/:id/start` | passer en `in_progress` (host) |
| POST | `/sessions/:id/finish` | terminer (host) |
| DELETE | `/sessions/:id` | annuler (host) |

## Tournaments

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/tournaments` | créer `{ name, gameId, format, maxPlayers, seeding }` |
| GET | `/tournaments` | lister (`?status=`) |
| GET | `/tournaments/:id` | détail + joueurs + bracket |
| POST | `/tournaments/:id/join` | s'inscrire (avec `level?`) |
| POST | `/tournaments/:id/leave` | se désinscrire |
| POST | `/tournaments/:id/start` | générer le bracket et démarrer (créateur) |
| GET | `/tournaments/:id/bracket` | arbre des matchs par tour |
| POST | `/matches/:id/result` | saisir le résultat `{ winnerId }` (créateur / arbitre) |
| POST | `/tournaments/:id/finish` | clôturer (créateur) |

## Social

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/leaderboards` | mes classements privés |
| POST | `/leaderboards` | créer `{ name, gameId? }` + membres |
| GET | `/leaderboards/:id` | classement avec scores |
| POST | `/leaderboards/:id/members` | ajouter des amis |
| DELETE | `/leaderboards/:id/members/:userId` | retirer un membre |
| GET | `/clips` | fil social (`?userId=`) |
| POST | `/clips` | publier un clip/résultat `{ title, mediaUrl, gameId?, kind }` |
| DELETE | `/clips/:id` | supprimer son clip |

## WebSocket (`/ws`, namespace principal)

Connexion authentifiée par token (handshake `auth.token`).

### Événements client → serveur

| Événement | Payload | Description |
|---|---|---|
| `presence:update` | `{ status }` | online / in_game / offline |
| `session:invite` | `{ sessionId, userIds }` | inviter des amis à une session |

### Événements serveur → client

| Événement | Payload | Description |
|---|---|---|
| `presence:changed` | `{ userId, status }` | un ami change de statut |
| `friend:request` | `{ friendshipId, from }` | nouvelle demande d'ami |
| `friend:accepted` | `{ friendshipId }` | demande acceptée |
| `session:invitation` | `{ sessionId, from }` | invitation à une session |
| `session:updated` | `{ sessionId, status }` | session rejointe / quittée / démarrée |
| `tournament:updated` | `{ tournamentId, status }` | bracket généré, tour terminé |
| `match:result` | `{ matchId, winnerId }` | résultat enregistré |
