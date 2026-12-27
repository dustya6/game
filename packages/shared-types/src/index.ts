export type UUID = string;

export const Platform = {
  Steam: 'steam',
  Epic: 'epic',
  Riot: 'riot',
  Ubisoft: 'ubisoft',
  Ea: 'ea',
  Other: 'other',
} as const;
export type Platform = (typeof Platform)[keyof typeof Platform];

export const PresenceStatus = {
  Online: 'online',
  InGame: 'in_game',
  Offline: 'offline',
} as const;
export type PresenceStatus = (typeof PresenceStatus)[keyof typeof PresenceStatus];

export const FriendshipStatus = {
  Pending: 'pending',
  Accepted: 'accepted',
  Blocked: 'blocked',
} as const;
export type FriendshipStatus = (typeof FriendshipStatus)[keyof typeof FriendshipStatus];

export const SessionStatus = {
  Open: 'open',
  Full: 'full',
  InProgress: 'in_progress',
  Finished: 'finished',
  Cancelled: 'cancelled',
} as const;
export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

export const TournamentFormat = {
  SingleElimination: 'single_elimination',
  DoubleElimination: 'double_elimination',
  RoundRobin: 'round_robin',
} as const;
export type TournamentFormat = (typeof TournamentFormat)[keyof typeof TournamentFormat];

export const Seeding = {
  Random: 'random',
  Balanced: 'balanced',
} as const;
export type Seeding = (typeof Seeding)[keyof typeof Seeding];

export const TournamentStatus = {
  Draft: 'draft',
  Open: 'open',
  InProgress: 'in_progress',
  Finished: 'finished',
  Cancelled: 'cancelled',
} as const;
export type TournamentStatus = (typeof TournamentStatus)[keyof typeof TournamentStatus];

export const MatchStatus = {
  Pending: 'pending',
  InProgress: 'in_progress',
  Done: 'done',
} as const;
export type MatchStatus = (typeof MatchStatus)[keyof typeof MatchStatus];

export const ClipKind = {
  Clip: 'clip',
  Result: 'result',
} as const;
export type ClipKind = (typeof ClipKind)[keyof typeof ClipKind];

export interface User {
  id: UUID;
  email: string;
  username: string;
  avatarUrl: string | null;
  bio: string;
  isPremium: boolean;
  premiumUntil: string | null;
  status: PresenceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Game {
  id: UUID;
  name: string;
  platform: Platform;
  externalId: string | null;
  iconUrl: string | null;
}

export type Stats = Record<string, number | string | boolean>;

export interface UserGame {
  userId: UUID;
  gameId: UUID;
  source: 'auto' | 'manual';
  platformAccount: string | null;
  level: number | null;
  stats: Stats | null;
  detectedAt: string;
}

export interface Friendship {
  userId: UUID;
  friendId: UUID;
  status: FriendshipStatus;
  createdAt: string;
}

export interface Session {
  id: UUID;
  hostId: UUID;
  gameId: UUID;
  name: string;
  maxPlayers: number;
  status: SessionStatus;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionPlayer {
  sessionId: UUID;
  userId: UUID;
  joinedAt: string;
}

export interface Tournament {
  id: UUID;
  creatorId: UUID;
  gameId: UUID;
  name: string;
  format: TournamentFormat;
  maxPlayers: number;
  seeding: Seeding;
  status: TournamentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TournamentPlayer {
  tournamentId: UUID;
  userId: UUID;
  level: number | null;
  seed: number | null;
}

export interface Match {
  id: UUID;
  tournamentId: UUID | null;
  sessionId: UUID | null;
  round: number;
  player1Id: UUID | null;
  player2Id: UUID | null;
  winnerId: UUID | null;
  status: MatchStatus;
}

export interface Clip {
  id: UUID;
  userId: UUID;
  gameId: UUID | null;
  title: string;
  mediaUrl: string;
  kind: ClipKind;
  createdAt: string;
}

export interface Leaderboard {
  id: UUID;
  name: string;
  ownerId: UUID;
  gameId: UUID | null;
}

export interface LeaderboardMember {
  leaderboardId: UUID;
  userId: UUID;
  score: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface ApiError {
  statusCode: number;
  message: string;
  error: string;
}
