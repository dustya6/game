# Modèle de données

Schéma logique (indépendant du SGBD). Les ID sont des UUID. `created_at` / `updated_at` sur toutes les tables.

## Entités

### `users`
| champ | type | notes |
|---|---|---|
| id | uuid PK | |
| email | string UNIQUE | |
| username | string UNIQUE | pseudo principal |
| password_hash | string | bcrypt/argon2 |
| avatar_url | string NULL | |
| is_premium | bool | défaut false |
| premium_until | datetime NULL | |
| status | enum | online / in_game / offline (mis à jour via WebSocket) |

### `games`
Catalogue des jeux connus (peuplé manuellement + enrichi par les API plateformes).
| champ | type | notes |
|---|---|---|
| id | uuid PK | |
| name | string | ex. « Valorant » |
| platform | enum | steam / epic / riot / ubisoft / ea / other |
| external_id | string NULL | id chez la plateforme (appid Steam...) |
| icon_url | string NULL | |

### `user_games`
Jeux d'un utilisateur (détectés auto ou ajoutés manuellement).
| champ | type | notes |
|---|---|---|
| user_id | FK users | PK composite |
| game_id | FK games | PK composite |
| source | enum | auto / manual |
| platform_account | string NULL | pseudo sur la plateforme (ex. Riot ID) |
| level | int NULL | niveau dans le jeu |
| stats | jsonb NULL | statistiques libres par jeu |
| detected_at | datetime | dernière détection locale |

### `friendships`
| champ | type | notes |
|---|---|---|
| user_id | FK users | PK composite (ordre canonique : min/max des id) |
| friend_id | FK users | PK composite |
| status | enum | pending / accepted / blocked |
| created_at | datetime | demande initiale |

### `sessions`
Une session = une partie organisée.
| champ | type | notes |
|---|---|---|
| id | uuid PK | |
| host_id | FK users | créateur |
| game_id | FK games | |
| name | string | |
| max_players | int | |
| status | enum | open / full / in_progress / finished / cancelled |
| scheduled_at | datetime NULL | |

### `session_players`
| champ | type | notes |
|---|---|---|
| session_id | FK sessions | PK composite |
| user_id | FK users | PK composite |
| joined_at | datetime | |

### `tournaments`
| champ | type | notes |
|---|---|---|
| id | uuid PK | |
| creator_id | FK users | |
| game_id | FK games | |
| name | string | |
| format | enum | single_elimination / double_elimination / round_robin |
| max_players | int | |
| seeding | enum | random / balanced (par niveau) |
| status | enum | draft / open / in_progress / finished / cancelled |

### `tournament_players`
| champ | type | notes |
|---|---|---|
| tournament_id | FK tournaments | PK composite |
| user_id | FK users | PK composite |
| level | int NULL | niveau déclaré (NULL = inconnu) |
| seed | int NULL | position attribuée après génération du bracket |

### `matches`
Un affrontement (bracket de tournoi ou match de session).
| champ | type | notes |
|---|---|---|
| id | uuid PK | |
| tournament_id | FK tournaments NULL | NULL si match de session |
| session_id | FK sessions NULL | |
| round | int | numéro de tour (bracket) |
| player1_id | FK users NULL | NULL = bye |
| player2_id | FK users NULL | |
| winner_id | FK users NULL | renseigné à la saisie du résultat |
| status | enum | pending / in_progress / done |

### `clips`
Clips / résultats publiés sur le profil social.
| champ | type | notes |
|---|---|---|
| id | uuid PK | |
| user_id | FK users | |
| game_id | FK games NULL | |
| title | string | |
| media_url | string | stockage objet (S3-like) |
| kind | enum | clip / result |
| created_at | datetime | |

### `leaderboards`
Classements privés.
| champ | type | notes |
|---|---|---|
| id | uuid PK | |
| name | string | |
| owner_id | FK users | |
| game_id | FK games NULL | NULL = multi-jeux |

### `leaderboard_members`
| champ | type | notes |
|---|---|---|
| leaderboard_id | FK leaderboards | PK composite |
| user_id | FK users | PK composite |
| score | numeric | recalculé depuis les stats / résultats |

## Relations principales

```
users 1—n user_games n—1 games
users 1—n friendships (self-relation n—n via friendships)
users 1—n sessions (host) ; sessions n—n users via session_players
users 1—n tournaments (creator) ; tournaments n—n users via tournament_players
tournaments 1—n matches ; matches n—2 users (player1, player2, winner)
users 1—n clips ; users 1—n leaderboards n—n users via leaderboard_members
```

## Index utiles

- `users(username)`, `users(email)` — UNIQUE
- `friendships(user_id)`, `friendships(friend_id)` — recherche d'amis dans les deux sens
- `sessions(status, game_id)` — lister les sessions ouvertes par jeu
- `matches(tournament_id, round)` — reconstruire un bracket
- `tournament_players(tournament_id)`
- `user_games(user_id)` — profil « mes jeux »
