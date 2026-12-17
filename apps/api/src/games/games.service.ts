import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Game, Platform, UserGame } from '@gamers-hub/shared-types';
import { DatabaseService } from '../database/database.service';
import { AddUserGameDto } from './dto/add-user-game.dto';
import { DetectDto } from './dto/detect.dto';
import { UpdateUserGameDto } from './dto/update-user-game.dto';

interface GameRow {
  id: string;
  name: string;
  platform: Platform;
  external_id: string | null;
  icon_url: string | null;
}

interface UserGameRow {
  user_id: string;
  game_id: string;
  source: 'auto' | 'manual';
  platform_account: string | null;
  level: number | null;
  stats: Record<string, number | string | boolean> | null;
  detected_at: Date;
}

@Injectable()
export class GamesService {
  constructor(private readonly db: DatabaseService) {}

  async listGames(query: string | undefined, platform: string | undefined): Promise<Game[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (query) {
      params.push(`%${query.toLowerCase()}%`);
      conditions.push(`LOWER(name) LIKE $${params.length}`);
    }
    if (platform) {
      params.push(platform);
      conditions.push(`platform = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await this.db.query<GameRow>(
      `SELECT id, name, platform, external_id, icon_url FROM games ${where} ORDER BY name LIMIT 100`,
      params,
    );
    return result.rows.map(this.toGame);
  }

  async getGame(id: string): Promise<Game> {
    const result = await this.db.query<GameRow>(
      'SELECT id, name, platform, external_id, icon_url FROM games WHERE id = $1',
      [id],
    );
    if (!result.rows[0]) {
      throw new NotFoundException('Jeu introuvable');
    }
    return this.toGame(result.rows[0]);
  }

  async getMyGames(userId: string): Promise<(UserGame & { game: Game })[]> {
    const result = await this.db.query<UserGameRow & GameRow>(
      `SELECT ug.user_id, ug.game_id, ug.source, ug.platform_account, ug.level, ug.stats, ug.detected_at,
              g.id, g.name, g.platform, g.external_id, g.icon_url
       FROM user_games ug JOIN games g ON g.id = ug.game_id
       WHERE ug.user_id = $1 ORDER BY ug.detected_at DESC`,
      [userId],
    );
    return result.rows.map((row) => ({
      ...this.toUserGame(row),
      game: this.toGame(row),
    }));
  }

  async addMyGame(userId: string, dto: AddUserGameDto): Promise<UserGame & { game: Game }> {
    if (!dto.gameId && !dto.name) {
      throw new BadRequestException('gameId ou name requis');
    }
    const gameId = dto.gameId ?? (await this.createCustomGame(dto.name!, dto.platform));
    await this.db.query(
      `INSERT INTO user_games (user_id, game_id, source, platform_account, level, stats)
       VALUES ($1, $2, 'manual', $3, $4, $5)
       ON CONFLICT (user_id, game_id) DO UPDATE SET
         source = 'manual', platform_account = EXCLUDED.platform_account,
         level = EXCLUDED.level, stats = EXCLUDED.stats, detected_at = now()`,
      [userId, gameId, dto.platformAccount ?? null, dto.level ?? null, dto.stats ?? null],
    );
    const game = await this.getGame(gameId);
    const mine = await this.db.query<UserGameRow>(
      'SELECT * FROM user_games WHERE user_id = $1 AND game_id = $2',
      [userId, gameId],
    );
    return { ...this.toUserGame(mine.rows[0]), game };
  }

  async updateMyGame(userId: string, gameId: string, dto: UpdateUserGameDto): Promise<UserGame> {
    const result = await this.db.query<UserGameRow>(
      `UPDATE user_games SET
         platform_account = COALESCE($3, platform_account),
         level = COALESCE($4, level),
         stats = COALESCE($5, stats)
       WHERE user_id = $1 AND game_id = $2
       RETURNING *`,
      [userId, gameId, dto.platformAccount ?? null, dto.level ?? null, dto.stats ?? null],
    );
    if (!result.rows[0]) {
      throw new NotFoundException('Jeu non trouvé dans ta bibliothèque');
    }
    return this.toUserGame(result.rows[0]);
  }

  async removeMyGame(userId: string, gameId: string): Promise<void> {
    const result = await this.db.query(
      'DELETE FROM user_games WHERE user_id = $1 AND game_id = $2',
      [userId, gameId],
    );
    if (!result.rowCount) {
      throw new NotFoundException('Jeu non trouvé dans ta bibliothèque');
    }
  }

  async detect(userId: string, dto: DetectDto): Promise<{ added: number; games: Game[] }> {
    const games: Game[] = [];
    for (const item of dto.detected) {
      const gameId = await this.upsertDetectedGame(item.platform, item.externalId ?? null, item.name);
      await this.db.query(
        `INSERT INTO user_games (user_id, game_id, source, detected_at)
         VALUES ($1, $2, 'auto', now())
         ON CONFLICT (user_id, game_id) DO UPDATE SET detected_at = now()`,
        [userId, gameId],
      );
      games.push(await this.getGame(gameId));
    }
    return { added: games.length, games };
  }

  private async createCustomGame(name: string, platform: Platform): Promise<string> {
    const result = await this.db.query<GameRow>(
      `INSERT INTO games (name, platform) VALUES ($1, $2) RETURNING id`,
      [name, platform],
    );
    return result.rows[0].id;
  }

  private async upsertDetectedGame(
    platform: Platform,
    externalId: string | null,
    name: string,
  ): Promise<string> {
    if (externalId) {
      const existing = await this.db.query<GameRow>(
        'SELECT id FROM games WHERE platform = $1 AND external_id = $2',
        [platform, externalId],
      );
      if (existing.rows[0]) {
        await this.db.query('UPDATE games SET name = $1 WHERE id = $2', [name, existing.rows[0].id]);
        return existing.rows[0].id;
      }
      const inserted = await this.db.query<GameRow>(
        'INSERT INTO games (name, platform, external_id) VALUES ($1, $2, $3) RETURNING id',
        [name, platform, externalId],
      );
      return inserted.rows[0].id;
    }
    const existing = await this.db.query<GameRow>(
      'SELECT id FROM games WHERE platform = $1 AND external_id IS NULL AND LOWER(name) = LOWER($2)',
      [platform, name],
    );
    if (existing.rows[0]) {
      return existing.rows[0].id;
    }
    const inserted = await this.db.query<GameRow>(
      'INSERT INTO games (name, platform) VALUES ($1, $2) RETURNING id',
      [name, platform],
    );
    return inserted.rows[0].id;
  }

  private toGame(row: GameRow): Game {
    return {
      id: row.id,
      name: row.name,
      platform: row.platform,
      externalId: row.external_id,
      iconUrl: row.icon_url,
    };
  }

  private toUserGame(row: UserGameRow): UserGame {
    return {
      userId: row.user_id,
      gameId: row.game_id,
      source: row.source,
      platformAccount: row.platform_account,
      level: row.level,
      stats: row.stats,
      detectedAt: String(row.detected_at),
    };
  }
}
