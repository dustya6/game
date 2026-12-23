import { Injectable, NotFoundException } from '@nestjs/common';
import { Game, UserGame } from '@gamers-hub/shared-types';
import { DatabaseService } from '../database/database.service';
import { FriendsService, PublicUser } from '../friends/friends.service';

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
      'SELECT id, username, avatar_url, is_premium, premium_until, status, created_at, updated_at FROM users WHERE id = $1',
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

  async compare(userId: string, otherId: string): Promise<{
    me: (UserGame & { game: Game })[];
    other: (UserGame & { game: Game })[];
  }> {
    const [me, other] = await Promise.all([this.getProfile(userId), this.getProfile(otherId)]);
    return { me: me.games, other: other.games };
  }
}
