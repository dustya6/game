import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Friendship, PresenceStatus, User } from '@gamers-hub/shared-types';
import { DatabaseService } from '../database/database.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

interface UserRow {
  id: string;
  email: string;
  username: string;
  avatar_url: string | null;
  bio: string;
  is_premium: boolean;
  premium_until: Date | string | null;
  status: string;
  created_at: Date | string;
  updated_at: Date | string;
}

interface FriendshipRow {
  user_id: string;
  friend_id: string;
  status: string;
  created_at: Date | string;
}

export type PublicUser = Omit<User, 'email'>;

@Injectable()
export class FriendsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async listFriends(userId: string): Promise<{ friend: PublicUser; since: string }[]> {
    const result = await this.db.query<FriendshipRow & UserRow>(
      `SELECT f.user_id, f.friend_id, f.status, f.created_at,
              u.id, u.username, u.avatar_url, u.is_premium, u.premium_until, u.status, u.created_at, u.updated_at, u.email
       FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.user_id = $1 THEN f.friend_id ELSE f.user_id END
       WHERE f.status = 'accepted' AND (f.user_id = $1 OR f.friend_id = $1)
       ORDER BY u.username`,
      [userId],
    );
    return result.rows.map((row) => ({ friend: this.toPublicUser(row), since: String(row.created_at) }));
  }

  async listPending(userId: string): Promise<{
    received: { friendshipId: string; from: PublicUser }[];
    sent: { to: PublicUser }[];
  }> {
    const received = await this.db.query<FriendshipRow & UserRow>(
      `SELECT f.user_id, f.friend_id, f.status, f.created_at,
              u.id, u.username, u.avatar_url, u.is_premium, u.premium_until, u.status, u.created_at, u.updated_at, u.email
       FROM friendships f JOIN users u ON u.id = f.user_id
       WHERE f.friend_id = $1 AND f.status = 'pending'`,
      [userId],
    );
    const sent = await this.db.query<FriendshipRow & UserRow>(
      `SELECT f.user_id, f.friend_id, f.status, f.created_at,
              u.id, u.username, u.avatar_url, u.is_premium, u.premium_until, u.status, u.created_at, u.updated_at, u.email
       FROM friendships f JOIN users u ON u.id = f.friend_id
       WHERE f.user_id = $1 AND f.status = 'pending'`,
      [userId],
    );
    return {
      received: received.rows.map((row) => ({
        friendshipId: `${row.user_id}:${row.friend_id}`,
        from: this.toPublicUser(row),
      })),
      sent: sent.rows.map((row) => ({ to: this.toPublicUser(row) })),
    };
  }

  async sendRequest(userId: string, username: string): Promise<void> {
    const target = await this.db.query<UserRow>('SELECT * FROM users WHERE LOWER(username) = LOWER($1)', [username]);
    if (!target.rows[0]) {
      throw new NotFoundException('Utilisateur introuvable');
    }
    const targetId = target.rows[0].id;
    if (targetId === userId) {
      throw new BadRequestException('Tu ne peux pas t\'ajouter toi-même');
    }
    const existing = await this.db.query<FriendshipRow>(
      `SELECT * FROM friendships WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)`,
      [userId, targetId],
    );
    if (existing.rows[0]) {
      const status = existing.rows[0].status;
      if (status === 'accepted') throw new ConflictException('Vous êtes déjà amis');
      if (status === 'pending') throw new ConflictException('Demande déjà en cours');
      if (status === 'blocked') throw new ForbiddenException('Demande bloquée');
    }
    await this.db.query(
      "INSERT INTO friendships (user_id, friend_id, status) VALUES ($1, $2, 'pending')",
      [userId, targetId],
    );
    const me = await this.db.query<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    this.realtime.emitToUser(targetId, 'friend:request', {
      from: this.toPublicUser(me.rows[0]),
    });
  }

  async accept(userId: string, friendshipId: string): Promise<void> {
    const [requesterId, targetId] = friendshipId.split(':');
    if (targetId !== userId) {
      throw new ForbiddenException('Seul le destinataire peut accepter');
    }
    const result = await this.db.query(
      "UPDATE friendships SET status = 'accepted' WHERE user_id = $1 AND friend_id = $2 AND status = 'pending'",
      [requesterId, targetId],
    );
    if (!result.rowCount) {
      throw new NotFoundException('Demande introuvable');
    }
    this.realtime.emitToUser(requesterId, 'friend:accepted', { by: userId });
  }

  async block(userId: string, otherId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO friendships (user_id, friend_id, status) VALUES ($1, $2, 'blocked')
       ON CONFLICT (user_id, friend_id) DO UPDATE SET status = 'blocked'`,
      [userId, otherId],
    );
    await this.db.query('DELETE FROM friendships WHERE user_id = $1 AND friend_id = $2', [otherId, userId]);
  }

  async remove(userId: string, otherId: string): Promise<void> {
    const result = await this.db.query(
      `DELETE FROM friendships WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)`,
      [userId, otherId],
    );
    if (!result.rowCount) {
      throw new NotFoundException('Relation introuvable');
    }
  }

  async activity(userId: string): Promise<{ friend: PublicUser }[]> {
    return this.listFriends(userId);
  }

  toPublicUser(row: UserRow): PublicUser {
    return {
      id: row.id,
      username: row.username,
      avatarUrl: row.avatar_url,
      bio: (row as { bio?: string }).bio ?? "",
      isPremium: row.is_premium,
      premiumUntil: row.premium_until ? String(row.premium_until) : null,
      status: row.status as PresenceStatus,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}
