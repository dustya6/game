import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Game, UserGame } from '@gamers-hub/shared-types';
import { DatabaseService } from '../database/database.service';
import { FriendsService, PublicUser } from '../friends/friends.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

interface GameRow {
  id: string;
  name: string;
  platform: string;
  external_id: string | null;
  icon_url: string | null;
}

interface UserGameRow {
  user_id: string;
  game_id: string;
  source: string;
  platform_account: string | null;
  level: number | null;
  stats: Record<string, number | string | boolean> | null;
  detected_at: Date;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly friendsService: FriendsService,
  ) {}

  async getProfile(id: string): Promise<{ user: PublicUser; games: (UserGame & { game: Game })[] }> {
    const user = await this.db.query(
      'SELECT id, username, avatar_url, bio, is_premium, premium_until, status, created_at, updated_at FROM users WHERE id = $1',
      [id],
    );
    if (!user.rows[0]) {
      throw new NotFoundException('Utilisateur introuvable');
    }
    const games = await this.db.query<UserGameRow & GameRow>(
      `SELECT ug.user_id, ug.game_id, ug.source, ug.platform_account, ug.level, ug.stats, ug.detected_at,
              g.id, g.name, g.platform, g.external_id, g.icon_url
       FROM user_games ug JOIN games g ON g.id = ug.game_id
       WHERE ug.user_id = $1 ORDER BY ug.detected_at DESC`,
      [id],
    );
    return {
      user: this.friendsService.toPublicUser(user.rows[0] as never),
      games: games.rows.map((row) => ({
        userId: row.user_id,
        gameId: row.game_id,
        source: row.source as UserGame['source'],
        platformAccount: row.platform_account,
        level: row.level,
        stats: row.stats,
        detectedAt: String(row.detected_at),
        game: {
          id: row.id,
          name: row.name,
          platform: row.platform as Game['platform'],
          externalId: row.external_id,
          iconUrl: row.icon_url,
        },
      })),
    };
  }

  async updateMe(userId: string, dto: UpdateProfileDto): Promise<PublicUser> {
    const current = await this.db.query<{ username: string; username_changed_at: Date | null }>(
      'SELECT username, username_changed_at FROM users WHERE id = $1',
      [userId],
    );
    if (!current.rows[0]) {
      throw new NotFoundException('Utilisateur introuvable');
    }
    const wantsUsernameChange = dto.username && dto.username !== current.rows[0].username;
    if (wantsUsernameChange) {
      const lastChange = current.rows[0].username_changed_at;
      if (lastChange && new Date(lastChange).getTime() > Date.now() - 2 * 30 * 24 * 3600 * 1000) {
        const nextAllowed = new Date(new Date(lastChange).getTime() + 2 * 30 * 24 * 3600 * 1000);
        throw new ForbiddenException(
          `Pseudo modifiable tous les 2 mois — prochaine fois le ${nextAllowed.toLocaleDateString('fr-FR')}`,
        );
      }
      const existing = await this.db.query('SELECT id FROM users WHERE LOWER(username) = LOWER($1) AND id <> $2', [dto.username, userId]);
      if (existing.rows[0]) {
        throw new ConflictException('Ce pseudo est déjà pris');
      }
    }
    const updated = await this.db.query(
      `UPDATE users SET
         username = COALESCE($2, username),
         username_changed_at = CASE WHEN $4 THEN now() ELSE username_changed_at END,
         bio = COALESCE($3, bio),
         updated_at = now()
       WHERE id = $1
       RETURNING id, username, avatar_url, bio, is_premium, premium_until, status, created_at, updated_at`,
      [userId, dto.username ?? null, dto.bio ?? null, wantsUsernameChange],
    );
    if (!updated.rows[0]) {
      throw new NotFoundException('Utilisateur introuvable');
    }
    return this.friendsService.toPublicUser(updated.rows[0] as never);
  }

  async setAvatar(userId: string, url: string): Promise<PublicUser> {
    const updated = await this.db.query(
      `UPDATE users SET avatar_url = $2, updated_at = now() WHERE id = $1
       RETURNING id, username, avatar_url, bio, is_premium, premium_until, status, created_at, updated_at`,
      [userId, url],
    );
    if (!updated.rows[0]) {
      throw new NotFoundException('Utilisateur introuvable');
    }
    return this.friendsService.toPublicUser(updated.rows[0] as never);
  }

  async compare(userId: string, otherId: string): Promise<{
    me: (UserGame & { game: Game })[];
    other: (UserGame & { game: Game })[];
  }> {
    const [me, other] = await Promise.all([this.getProfile(userId), this.getProfile(otherId)]);
    return { me: me.games, other: other.games };
  }
}
