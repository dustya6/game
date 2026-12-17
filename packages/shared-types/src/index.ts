export type UUID = string;

export enum Platform {
  Steam = 'steam',
  Epic = 'epic',
  Riot = 'riot',
  Ubisoft = 'ubisoft',
  Ea = 'ea',
  Other = 'other',
}

export enum PresenceStatus {
  Online = 'online',
  InGame = 'in_game',
  Offline = 'offline',
}

export enum FriendshipStatus {
  Pending = 'pending',
  Accepted = 'accepted',
  Blocked = 'blocked',
}

export enum SessionStatus {
  Open = 'open',
  Full = 'full',
  InProgress = 'in_progress',
  Finished = 'finished',
  Cancelled = 'cancelled',
}

export enum TournamentFormat {
  SingleElimination = 'single_elimination',
  DoubleElimination = 'double_elimination',
  RoundRobin = 'round_robin',
}

export enum Seeding {
  Random = 'random',
  Balanced = 'balanced',
}

export enum TournamentStatus {
  Draft = 'draft',
  Open = 'open',
  InProgress = 'in_progress',
  Finished = 'finished',
  Cancelled = 'cancelled',
}

export enum MatchStatus {
  Pending = 'pending',
  InProgress = 'in_progress',
  Done = 'done',
}

export enum ClipKind {
  Clip = 'clip',
  Result = 'result',
}

export interface User {
  id: UUID;
  email: string;
  username: string;
  avatarUrl: string | null;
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
