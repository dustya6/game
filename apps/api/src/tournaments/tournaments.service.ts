import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateTournamentDto } from './dto/tournament.dto';

interface TournamentRow {
  id: string;
  creator_id: string;
  game_id: string;
  name: string;
  format: string;
  status: string;
  created_at: Date | string;
  updated_at: Date | string;
}

interface MatchRow {
  id: string;
  tournament_id: string;
  round: number;
  slot: number;
  player1_id: string | null;
  player2_id: string | null;
  score1: number | null;
  score2: number | null;
  winner_id: string | null;
  status: string;
}

export interface TournamentDetail {
  id: string;
  name: string;
  format: string;
  status: string;
  creatorId: string;
  game: { id: string; name: string; platform: string };
  players: { id: string; username: string; avatar_url: string | null }[];
  matches: (MatchRow & { player1_name: string | null; player2_name: string | null; winner_name: string | null })[];
  createdAt: string;
}

@Injectable()
export class TournamentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async create(userId: string, dto: CreateTournamentDto): Promise<TournamentDetail> {
    const game = await this.db.query('SELECT * FROM games WHERE id = $1', [dto.gameId]);
    if (!game.rows[0]) throw new NotFoundException('Jeu introuvable');
    const playerIds = [...new Set([userId, ...dto.playerIds])];
    if (playerIds.length < 2) throw new BadRequestException('Il faut au moins 2 joueurs');
    if (playerIds.length > 32) throw new BadRequestException('32 joueurs max');
    const inserted = await this.db.query<TournamentRow>(
      `INSERT INTO tournaments (creator_id, game_id, name, format) VALUES ($1, $2, $3, $4) RETURNING *`,
      [userId, dto.gameId, dto.name, dto.format],
    );
    const t = inserted.rows[0];
    for (let i = 0; i < playerIds.length; i++) {
      await this.db.query('INSERT INTO tournament_players (tournament_id, user_id, seed) VALUES ($1, $2, $3)', [t.id, playerIds[i], i + 1]);
    }
    await this.broadcast(t.id);
    return this.get(t.id);
  }

  async listMine(userId: string): Promise<TournamentDetail[]> {
    const result = await this.db.query<TournamentRow>(
      `SELECT DISTINCT t.* FROM tournaments t
       JOIN tournament_players tp ON tp.tournament_id = t.id
       WHERE tp.user_id = $1 ORDER BY t.created_at DESC`,
      [userId],
    );
    return Promise.all(result.rows.map((r) => this.get(r.id)));
  }

  async get(id: string): Promise<TournamentDetail> {
    const t = await this.db.query<TournamentRow & { game_name: string; game_platform: string }>(
      `SELECT t.*, g.name AS game_name, g.platform AS game_platform FROM tournaments t
       JOIN games g ON g.id = t.game_id WHERE t.id = $1`,
      [id],
    );
    if (!t.rows[0]) throw new NotFoundException('Tournoi introuvable');
    const row = t.rows[0];
    const players = await this.db.query<{ id: string; username: string; avatar_url: string | null }>(
      `SELECT u.id, u.username, u.avatar_url FROM tournament_players tp JOIN users u ON u.id = tp.user_id
       WHERE tp.tournament_id = $1 ORDER BY tp.seed`,
      [id],
    );
    const matches = await this.db.query<
      MatchRow & { player1_name: string | null; player2_name: string | null; winner_name: string | null }
    >(
      `SELECT m.*, u1.username AS player1_name, u2.username AS player2_name, uw.username AS winner_name
       FROM matches m
       LEFT JOIN users u1 ON u1.id = m.player1_id
       LEFT JOIN users u2 ON u2.id = m.player2_id
       LEFT JOIN users uw ON uw.id = m.winner_id
       WHERE m.tournament_id = $1 ORDER BY m.round, m.slot`,
      [id],
    );
    return {
      id: row.id,
      name: row.name,
      format: row.format,
      status: row.status,
      creatorId: row.creator_id,
      game: { id: row.game_id, name: row.game_name, platform: row.game_platform },
      players: players.rows,
      matches: matches.rows,
      createdAt: String(row.created_at),
    };
  }

  async start(userId: string, id: string): Promise<TournamentDetail> {
    const t = await this.get(id);
    if (t.creatorId !== userId) throw new ForbiddenException('Seul le créateur peut lancer');
    if (t.status !== 'open') throw new BadRequestException('Tournoi déjà lancé');
    if (t.players.length < 2) throw new BadRequestException('Pas assez de joueurs');
    const shuffled = [...t.players].sort(() => Math.random() - 0.5);
    if (t.format === 'round_robin') {
      let slot = 0;
      for (let i = 0; i < shuffled.length; i++) {
        for (let j = i + 1; j < shuffled.length; j++) {
          await this.db.query(
            `INSERT INTO matches (tournament_id, round, slot, player1_id, player2_id, status)
             VALUES ($1, 1, $2, $3, $4, 'pending')`,
            [id, slot++, shuffled[i].id, shuffled[j].id],
          );
        }
      }
    } else {
      let round = 1;
      let current = shuffled.map((p) => p.id);
      while (current.length > 1) {
        const next: string[] = [];
        for (let i = 0; i < current.length; i += 2) {
          const p1 = current[i];
          const p2 = i + 1 < current.length ? current[i + 1] : null;
          await this.db.query(
            `INSERT INTO matches (tournament_id, round, slot, player1_id, player2_id, status)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [id, round, i / 2, p1, p2, p2 ? 'pending' : 'done'],
          );
          next.push(p2 ? `__match_${round}_${i / 2}` : p1);
        }
        current = next;
        round++;
      }
    }
    await this.db.query("UPDATE tournaments SET status = 'in_progress', updated_at = now() WHERE id = $1", [id]);
    await this.broadcast(id);
    return this.get(id);
  }

  async setResult(userId: string, matchId: string, score1: number, score2: number): Promise<TournamentDetail> {
    const match = await this.db.query<MatchRow>('SELECT * FROM matches WHERE id = $1', [matchId]);
    if (!match.rows[0]) throw new NotFoundException('Match introuvable');
    const m = match.rows[0];
    const t = await this.get(m.tournament_id);
    const isPlayer = m.player1_id === userId || m.player2_id === userId;
    if (t.creatorId !== userId && !isPlayer) {
      throw new ForbiddenException('Seul un joueur du match ou le créateur peut entrer le score');
    }
    if (m.status === 'done') throw new BadRequestException('Match déjà terminé');
    if (!m.player1_id || !m.player2_id) throw new BadRequestException('Match à un seul joueur (bye)');
    if (score1 === score2) throw new BadRequestException('Pas de match nul — il faut un gagnant');
    const winnerId = score1 > score2 ? m.player1_id : m.player2_id;
    await this.db.query(
      `UPDATE matches SET score1 = $2, score2 = $3, winner_id = $4, status = 'done' WHERE id = $1`,
      [matchId, score1, score2, winnerId],
    );
    await this.advanceWinner(t, m, winnerId);
    if (t.format === 'single_elimination') {
      const remaining = await this.db.query('SELECT COUNT(*)::int AS n FROM matches WHERE tournament_id = $1 AND status != $2', [t.id, 'done']);
      if (remaining.rows[0].n === 0) {
        await this.db.query("UPDATE tournaments SET status = 'finished', updated_at = now() WHERE id = $1", [t.id]);
      }
    } else {
      const remaining = await this.db.query('SELECT COUNT(*)::int AS n FROM matches WHERE tournament_id = $1 AND status = $2', [t.id, 'pending']);
      if (remaining.rows[0].n === 0) {
        await this.db.query("UPDATE tournaments SET status = 'finished', updated_at = now() WHERE id = $1", [t.id]);
      }
    }
    await this.broadcast(t.id);
    return this.get(t.id);
  }

  private async advanceWinner(t: TournamentDetail, match: MatchRow, winnerId: string): Promise<void> {
    if (t.format !== 'single_elimination') return;
    const next = await this.db.query<MatchRow>(
      'SELECT * FROM matches WHERE tournament_id = $1 AND round = $2 AND slot = $3',
      [t.id, match.round + 1, Math.floor(match.slot / 2)],
    );
    if (!next.rows[0]) return;
    const nextMatch = next.rows[0];
    const column = match.slot % 2 === 0 ? 'player1_id' : 'player2_id';
    await this.db.query(`UPDATE matches SET ${column} = $2, status = CASE WHEN player1_id IS NOT NULL AND player2_id IS NOT NULL THEN 'pending' ELSE status END WHERE id = $1`, [nextMatch.id, winnerId]);
    const refreshed = await this.db.query<MatchRow>('SELECT * FROM matches WHERE id = $1', [nextMatch.id]);
    if (refreshed.rows[0].player1_id && refreshed.rows[0].player2_id && refreshed.rows[0].status !== 'pending') {
      await this.db.query("UPDATE matches SET status = 'pending' WHERE id = $1", [nextMatch.id]);
    }
  }

  private async broadcast(tournamentId: string): Promise<void> {
    const players = await this.db.query<{ user_id: string }>(
      'SELECT user_id FROM tournament_players WHERE tournament_id = $1',
      [tournamentId],
    );
    for (const p of players.rows) {
      this.realtime.emitToUser(p.user_id, 'tournament:updated', { tournamentId });
    }
  }
}
