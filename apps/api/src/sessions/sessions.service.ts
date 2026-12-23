import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Game, Session, SessionStatus, User } from '@gamers-hub/shared-types';
import { DatabaseService } from '../database/database.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateSessionDto, UpdateSessionDto } from './dto/session.dto';

interface SessionRow {
  id: string;
  host_id: string;
  game_id: string;
  name: string;
  max_players: number;
  status: string;
  scheduled_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface GameRow {
  id: string;
  name: string;
  platform: string;
  external_id: string | null;
  icon_url: string | null;
}

export type SessionWithMeta = Session & {
  game: Game;
  players: string[];
  playerCount: number;
};

@Injectable()
export class SessionsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async create(userId: string, dto: CreateSessionDto): Promise<SessionWithMeta> {
    const game = await this.db.query<GameRow>('SELECT * FROM games WHERE id = $1', [dto.gameId]);
    if (!game.rows[0]) {
      throw new NotFoundException('Jeu introuvable');
    }
    const inserted = await this.db.query<SessionRow>(
      `INSERT INTO sessions (host_id, game_id, name, max_players, scheduled_at)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, dto.gameId, dto.name, dto.maxPlayers, dto.scheduledAt ?? null],
    );
    const session = inserted.rows[0];
    await this.db.query(
      'INSERT INTO session_players (session_id, user_id) VALUES ($1, $2)',
      [session.id, userId],
    );
    return this.get(session.id);
  }

  async list(userId: string, gameId?: string, status?: string): Promise<SessionWithMeta[]> {
    const conditions = ["s.status IN ('open', 'in_progress')"];
    const params: unknown[] = [];
    if (gameId) {
      params.push(gameId);
      conditions.push(`s.game_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`s.status = $${params.length}`);
    }
    const result = await this.db.query<SessionRow>(
      `SELECT * FROM sessions s WHERE ${conditions.join(' AND ')} ORDER BY s.created_at DESC LIMIT 50`,
      params,
    );
    return Promise.all(result.rows.map((row) => this.get(row.id)));
  }

  async listMine(userId: string): Promise<SessionWithMeta[]> {
    const result = await this.db.query<SessionRow>(
      `SELECT s.* FROM sessions s
       JOIN session_players sp ON sp.session_id = s.id
       WHERE sp.user_id = $1 ORDER BY s.created_at DESC`,
      [userId],
    );
    return Promise.all(result.rows.map((row) => this.get(row.id)));
  }

  async get(id: string): Promise<SessionWithMeta> {
    const session = await this.db.query<SessionRow>('SELECT * FROM sessions WHERE id = $1', [id]);
    if (!session.rows[0]) {
      throw new NotFoundException('Session introuvable');
    }
    const row = session.rows[0];
    const game = await this.db.query<GameRow>('SELECT * FROM games WHERE id = $1', [row.game_id]);
    const players = await this.db.query<{ user_id: string }>(
      'SELECT user_id FROM session_players WHERE session_id = $1',
      [id],
    );
    return {
      id: row.id,
      hostId: row.host_id,
      gameId: row.game_id,
      name: row.name,
      maxPlayers: row.max_players,
      status: row.status as SessionStatus,
      scheduledAt: row.scheduled_at ? String(row.scheduled_at) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      game: {
        id: game.rows[0].id,
        name: game.rows[0].name,
        platform: game.rows[0].platform as Game['platform'],
        externalId: game.rows[0].external_id,
        iconUrl: game.rows[0].icon_url,
      },
      players: players.rows.map((p) => p.user_id),
      playerCount: players.rows.length,
    };
  }

  async join(userId: string, sessionId: string): Promise<SessionWithMeta> {
    const session = await this.get(sessionId);
    if (session.status !== 'open') {
      throw new BadRequestException('Session non ouverte');
    }
    if (session.players.includes(userId)) {
      throw new BadRequestException('Déjà dans la session');
    }
    if (session.playerCount >= session.maxPlayers) {
      throw new BadRequestException('Session complète');
    }
    await this.db.query(
      'INSERT INTO session_players (session_id, user_id) VALUES ($1, $2)',
      [sessionId, userId],
    );
    await this.setStatusIfFull(sessionId);
    await this.notify(sessionId, 'session:updated');
    return this.get(sessionId);
  }

  async leave(userId: string, sessionId: string): Promise<SessionWithMeta> {
    const session = await this.get(sessionId);
    if (session.hostId === userId) {
      throw new BadRequestException('L\'hôte ne peut pas quitter, annule la session');
    }
    await this.db.query(
      'DELETE FROM session_players WHERE session_id = $1 AND user_id = $2',
      [sessionId, userId],
    );
    await this.db.query(
      "UPDATE sessions SET status = 'open', updated_at = now() WHERE id = $1 AND status = 'full'",
      [sessionId],
    );
    await this.notify(sessionId, 'session:updated');
    return this.get(sessionId);
  }

  async update(userId: string, sessionId: string, dto: UpdateSessionDto): Promise<SessionWithMeta> {
    const session = await this.get(sessionId);
    if (session.hostId !== userId) {
      throw new ForbiddenException('Seul l\'hôte peut modifier');
    }
    await this.db.query(
      'UPDATE sessions SET name = COALESCE($2, name), max_players = COALESCE($3, max_players), updated_at = now() WHERE id = $1',
      [sessionId, dto.name ?? null, dto.maxPlayers ?? null],
    );
    return this.get(sessionId);
  }

  async setStatus(userId: string, sessionId: string, status: 'in_progress' | 'finished' | 'cancelled'): Promise<SessionWithMeta> {
    const session = await this.get(sessionId);
    if (session.hostId !== userId) {
      throw new ForbiddenException('Seul l\'hôte peut faire ça');
    }
    await this.db.query('UPDATE sessions SET status = $2, updated_at = now() WHERE id = $1', [sessionId, status]);
    await this.notify(sessionId, 'session:updated');
    return this.get(sessionId);
  }

  async remove(userId: string, sessionId: string): Promise<void> {
    const session = await this.get(sessionId);
    if (session.hostId !== userId) {
      throw new ForbiddenException('Seul l\'hôte peut annuler');
    }
    await this.db.query('DELETE FROM sessions WHERE id = $1', [sessionId]);
    await this.notify(sessionId, 'session:updated');
  }

  async invite(userId: string, sessionId: string, targetIds: string[]): Promise<void> {
    const session = await this.get(sessionId);
    if (session.hostId !== userId && !session.players.includes(userId)) {
      throw new ForbiddenException('Seuls les participants peuvent inviter');
    }
    const me = await this.db.query<{ username: string }>('SELECT username FROM users WHERE id = $1', [userId]);
    for (const targetId of targetIds) {
      this.realtime.emitToUser(targetId, 'session:invitation', {
        sessionId,
        name: session.name,
        game: session.game.name,
        from: me.rows[0]?.username,
      });
    }
  }

  private async setStatusIfFull(sessionId: string): Promise<void> {
    await this.db.query(
      `UPDATE sessions s SET status = 'full', updated_at = now()
       WHERE s.id = $1 AND s.status = 'open'
         AND (SELECT COUNT(*) FROM session_players sp WHERE sp.session_id = s.id) >= s.max_players`,
      [sessionId],
    );
  }

  private async notify(sessionId: string, event: string): Promise<void> {
    const players = await this.db.query<{ user_id: string }>(
      'SELECT user_id FROM session_players WHERE session_id = $1',
      [sessionId],
    );
    const session = await this.db.query<SessionRow>('SELECT * FROM sessions WHERE id = $1', [sessionId]);
    const payload = { sessionId, status: session.rows[0]?.status };
    for (const p of players.rows) {
      this.realtime.emitToUser(p.user_id, event, payload);
    }
  }
}
